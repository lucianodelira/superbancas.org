document.addEventListener('DOMContentLoaded', () => {
  const body = document.body;
  body.classList.add('modal-body');

  const modalHTML = `
    <div id="paymentModal">
      <div id="modalContent">
        <div id="modalInnerContent">
          <p id="status">Gerando pagamento, aguarde...</p>
          <div id="loadingSpinner"></div>
          <img id="qrCode" alt="QR Code do PIX" width="200" height="200" style="display: none;">
          <div id="pixKeySection" style="display: none;">
            <h2>Chave PIX</h2><br><br>Valor da transação: R$ 18,00<br><br>Após o pagamento, o sistema de palpites será desbloqueado.<br><br>
            <div id="pixKey" contenteditable="true"></div>
            <button id="copyButton">Copiar Chave PIX</button>
          </div>
          <p id="statusMessage"></p>
          <button class="closeModal">Fechar</button>
        </div>
      </div>
    </div>
    <div id="copyNotification">Chave PIX copiada!</div>
  `;
  document.body.insertAdjacentHTML("beforeend", modalHTML);

  const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyy9FEdlcPqTaK6ph0IXuFLckFsbw-K8O6lfuPmWETNn46xqLgf3Tx-WrJYD2mTemOGxA/exec';
  const PAYMENT_STORAGE_KEY = 'pixPayment';
  const EXPIRATION_TIME = 15 * 60 * 1000;

  let paymentId;
  let pollingInterval = null;

  window.openPaymentModal = function() {
    const savedPayment = getSavedPayment();
    if (savedPayment && Date.now() - savedPayment.timestamp < EXPIRATION_TIME) {
      loadSavedPayment(savedPayment);
      startPolling(savedPayment.paymentId);
    } else {
      openModal();
      createPayment();
    }
  };

  function openModal() {
    document.getElementById('paymentModal').style.display = 'flex';
    bindModalEvents();
  }

  function closeModal() {
    document.getElementById('paymentModal').style.display = 'none';
    stopPolling();
    resetModalContent();
  }

  function resetModalContent() {
    const modalInnerContent = document.getElementById('modalInnerContent');
    modalInnerContent.innerHTML = `
      <p id="status">Gerando pagamento, aguarde...</p>
      <div id="loadingSpinner"></div>
      <img id="qrCode" alt="QR Code do PIX" width="200" height="200" style="display: none;">
      <div id="pixKeySection" style="display: none;">
        <h2>Chave PIX</h2><br><br>Valor da transação: R$ 18,00<br><br>Após o pagamento, o sistema de palpites será desbloqueado.<br><br>
        <div id="pixKey" contenteditable="true"></div>
        <button id="copyButton">Copiar Chave PIX</button>
      </div>
      <p id="statusMessage"></p>
      <button class="closeModal">Fechar</button>
    `;
    bindModalEvents();
  }

  function bindModalEvents() {
    const closeModalButton = document.querySelector('.closeModal');
    if (closeModalButton) closeModalButton.onclick = closeModal;
    const copyButton = document.getElementById('copyButton');
    if (copyButton) copyButton.onclick = copyToClipboard;
  }

  function getSavedPayment() {
    const paymentData = localStorage.getItem(PAYMENT_STORAGE_KEY);
    return paymentData ? JSON.parse(paymentData) : null;
  }

  function savePayment(data) {
    localStorage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify({
      paymentId: data.paymentId,
      qrCodeBase64: data.qrCodeBase64,
      qrCodePix: data.qrCodePix,
      timestamp: Date.now()
    }));
  }

  function loadSavedPayment(data) {
    const qrCodeImage = document.getElementById('qrCode');
    const pixKey = document.getElementById('pixKey');
    const pixKeySection = document.getElementById('pixKeySection');
    qrCodeImage.src = `data:image/png;base64,${data.qrCodeBase64}`;
    qrCodeImage.style.display = 'block';
    pixKey.textContent = data.qrCodePix;
    pixKeySection.style.display = 'block';
    openModal();
    document.getElementById('status').textContent = 'Pagamento pendente! Aguardando confirmação...';
  }

  function startPolling(id) {
    stopPolling();
    paymentId = id;
    // Verifica imediatamente e depois a cada 3 segundos
    checkPaymentStatus(paymentId);
    pollingInterval = setInterval(() => checkPaymentStatus(paymentId), 3000);
  }

  function stopPolling() {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
  }

  async function createPayment() {
    const statusElement = document.getElementById('status');
    const spinner = document.getElementById('loadingSpinner');
    spinner.style.display = 'block';
    statusElement.textContent = 'Gerando pagamento, aguarde...';

    try {
      const response = await fetch(`${GOOGLE_SCRIPT_URL}?action=createPayment&amount=18`);
      const data = await response.json();

      if (data.success) {
        const codigoPix = data.pixKey || data.qrCodePix;
        savePayment({
          paymentId: data.paymentId,
          qrCodeBase64: data.qrCodeBase64,
          qrCodePix: codigoPix
        });

        const qrCodeImage = document.getElementById('qrCode');
        const pixKey = document.getElementById('pixKey');
        const pixKeySection = document.getElementById('pixKeySection');

        if (data.qrCodeBase64) {
          qrCodeImage.src = `data:image/png;base64,${data.qrCodeBase64}`;
          qrCodeImage.style.display = 'block';
        }
        pixKey.textContent = codigoPix || '';
        pixKeySection.style.display = 'block';
        spinner.style.display = 'none';
        statusElement.textContent = 'Pagamento gerado! Aguardando confirmação...';
        startPolling(data.paymentId);
      } else {
        spinner.style.display = 'none';
        statusElement.textContent = `Erro: ${data.error || data.message || 'não foi possível gerar o PIX'}`;
      }
    } catch (error) {
      spinner.style.display = 'none';
      statusElement.textContent = `Erro na conexão: ${error.message}`;
    }
  }

  async function checkPaymentStatus(paymentId) {
    try {
      const response = await fetch(`${GOOGLE_SCRIPT_URL}?action=checkPayment&paymentId=${encodeURIComponent(paymentId)}`);
      const data = await response.json();

      if (data.success) {
        const status = String(data.status || '').toUpperCase();
        if (status === 'PAID' || status === 'APPROVED') {
          stopPolling();
          showSuccessMessage();
          localStorage.setItem('privilegeAccess', 'true');
          localStorage.removeItem(PAYMENT_STORAGE_KEY);
          window.dispatchEvent(new Event('sb-paid'));
          // Força o desbloqueio imediato sem precisar atualizar
          if (typeof window.unlockPalpites === 'function') {
            window.unlockPalpites();
          }
        } else if (status === 'PENDING' || status === 'IN_PROCESS') {
          document.getElementById('status').textContent = 'Aguardando pagamento...';
        } else {
          stopPolling();
          localStorage.removeItem(PAYMENT_STORAGE_KEY);
          document.getElementById('statusMessage').textContent = `Status: ${data.statusDetail || status}`;
        }
      }
    } catch (error) {
      // Continua tentando mesmo se der erro de rede
      console.log('Erro na consulta, tentando novamente...', error.message);
    }
  }

  function showSuccessMessage() {
    document.getElementById('modalInnerContent').innerHTML = `
      <img id="successIcon" src="MPayment/BuyOK.png" alt="Pagamento realizado com sucesso">
      <h2>Pagamento realizado com sucesso!</h2>
      <p>Os palpites foram liberados.</p>
      <a class="closeModal">Fechar</a>
    `;
    bindModalEvents();
  }

  function copyToClipboard() {
    const pixKey = document.getElementById('pixKey').textContent;
    navigator.clipboard.writeText(pixKey).then(() => {
      const notification = document.getElementById('copyNotification');
      notification.style.display = 'block';
      setTimeout(() => { notification.style.display = 'none'; }, 2000);
    });
  }
});
