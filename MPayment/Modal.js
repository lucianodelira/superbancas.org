function createModal() {
  const antigo = document.getElementById("paywall");
  if (antigo) antigo.remove();

  const fundo = document.createElement("div");
  fundo.id = "paywall";
  fundo.className = "paywall";
  fundo.innerHTML =
    '<div class="paywall-card" role="dialog" aria-modal="true" aria-labelledby="paywall-titulo">' +
    '<p class="eyebrow">Acesso à grade</p>' +
    '<h2 id="paywall-titulo">R$ 18,00</h2>' +
    '<p>Pagamento único, via PIX. Libera milhar, centena, dezena e grupo neste aparelho. O histórico de acertos continua aberto.</p>' +
    '<button type="button" class="btn" id="paywall-pix">Pagar com PIX</button>' +
    '<button type="button" class="btn ghost" id="paywall-fechar">Fechar</button>' +
    "</div>";

  function fechar() {
    fundo.remove();
  }

  fundo.addEventListener("click", (evento) => {
    if (evento.target === fundo) fechar();
  });
  fundo.querySelector("#paywall-fechar").addEventListener("click", fechar);
  fundo.querySelector("#paywall-pix").addEventListener("click", () => {
    fechar();
    if (typeof openPaymentModal === "function") openPaymentModal();
  });

  document.body.appendChild(fundo);
}
