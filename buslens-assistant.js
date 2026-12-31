(() => {
  if (document.getElementById("bl-assistant-root")) return;

  const style = document.createElement("style");
  style.textContent = `
    #bl-assistant-root{position:fixed;right:18px;bottom:18px;z-index:9999;font-family:inherit;color:var(--text,#17243d)}
    #bl-assistant-toggle{width:60px;height:60px;border:0;border-radius:20px;background:linear-gradient(135deg,#43e2b3,#4d8cff);color:#08243a;font-size:25px;font-weight:900;box-shadow:0 12px 35px #071a3540;cursor:pointer}
    #bl-assistant-panel{display:none;position:absolute;right:0;bottom:72px;width:min(365px,calc(100vw - 28px));height:min(520px,calc(100dvh - 120px));background:var(--surface,#fff);border:1px solid var(--line,#e0e7f1);border-radius:22px;box-shadow:0 22px 70px #071a3540;overflow:hidden;flex-direction:column}
    #bl-assistant-panel.open{display:flex}
    .bl-chat-head{padding:16px;background:linear-gradient(120deg,#101b35,#17616a);color:#fff;display:flex;align-items:center;gap:11px}
    .bl-chat-avatar{width:39px;height:39px;border-radius:13px;background:#ffffff20;display:grid;place-items:center;font-size:21px}
    .bl-chat-head strong{display:block;font-size:14px}.bl-chat-head small{color:#c6e8e2;font-size:11px}
    #bl-chat-close{margin-left:auto;border:0;background:#ffffff20;color:white;border-radius:10px;width:34px;height:34px;font-size:19px}
    #bl-chat-messages{padding:14px;overflow:auto;display:flex;flex-direction:column;gap:10px;flex:1}
    .bl-chat-msg{max-width:88%;padding:10px 12px;border-radius:14px;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
    .bl-chat-msg.bot{background:var(--surface2,#f0f4fa);align-self:flex-start;border-bottom-left-radius:4px}
    .bl-chat-msg.user{background:#dff8ef;color:#075b47;align-self:flex-end;border-bottom-right-radius:4px}
    body.dark .bl-chat-msg.user{background:#17483d;color:#b8f7df}
    .bl-chat-suggestions{display:flex;gap:7px;flex-wrap:wrap;padding:0 12px 10px}
    .bl-chat-suggestions button{border:1px solid var(--line);background:var(--surface);color:var(--text);border-radius:20px;padding:7px 9px;font-size:10px;font-weight:750}
    .bl-chat-form{display:flex;gap:8px;padding:11px;border-top:1px solid var(--line)}
    #bl-chat-input{min-width:0;flex:1;border:1px solid var(--line);border-radius:12px;background:var(--surface2);color:var(--text);padding:11px;font:inherit;font-size:12px}
    #bl-chat-send{border:0;border-radius:12px;padding:0 15px;background:#19bd91;color:#062d25;font-weight:900}
    .bl-chat-note{padding:0 12px 9px;color:var(--muted);font-size:9px;text-align:center}
    @media(max-width:480px){#bl-assistant-root{right:13px;bottom:13px}#bl-assistant-toggle{width:56px;height:56px}}
    @media(prefers-reduced-motion:no-preference){#bl-assistant-toggle{transition:transform .2s}#bl-assistant-toggle:hover{transform:translateY(-3px)}}
  `;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "bl-assistant-root";
  root.innerHTML = `
    <section id="bl-assistant-panel" role="dialog" aria-label="BusLens travel assistant" aria-modal="false">
      <header class="bl-chat-head"><div class="bl-chat-avatar">✦</div><div><strong>BusLens Assistant</strong><small>Travel help, right here</small></div><button id="bl-chat-close" aria-label="Close chat">×</button></header>
      <div id="bl-chat-messages" aria-live="polite"><div class="bl-chat-msg bot">Hi! I'm the BusLens Assistant. Ask me about searching buses, bus types, or using BusLens.</div></div>
      <div class="bl-chat-suggestions"><button type="button">How do I search buses?</button><button type="button">What is a sleeper bus?</button><button type="button">Are demo buses bookable?</button></div>
      <form class="bl-chat-form" id="bl-chat-form"><input id="bl-chat-input" maxlength="500" placeholder="Ask a travel question…" autocomplete="off" aria-label="Your question"><button id="bl-chat-send" type="submit">Send</button></form>
      <div class="bl-chat-note">Answers are limited to BusLens help topics. Verify travel details with the operator.</div>
    </section>
    <button id="bl-assistant-toggle" aria-label="Open BusLens Assistant" aria-expanded="false">✦</button>
  `;
  document.body.appendChild(root);

  const panel = root.querySelector("#bl-assistant-panel");
  const toggle = root.querySelector("#bl-assistant-toggle");
  const messages = root.querySelector("#bl-chat-messages");
  const input = root.querySelector("#bl-chat-input");
  const form = root.querySelector("#bl-chat-form");

  function addMessage(text, who) {
    const node = document.createElement("div");
    node.className = "bl-chat-msg " + who;
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
  }
  function answer(question) {
    const q = question.toLowerCase();
    if (/demo|sample|bookable|booking.*demo/.test(q))
      return "Demo listings are samples only and are NOT bookable. Only verified live provider listings with an authorised booking route can be booked.";
    if (/search|find.*bus|book.*bus|route/.test(q))
      return "To search, enter your departure city, destination and travel date on the BusLens home screen, then tap Find my bus. Results depend on verified data available for that route.";
    if (/sleeper|seater|ac bus|bus type/.test(q))
      return "A seater bus has regular seats. A sleeper bus has berths for lying down. AC buses provide air-conditioning; check the individual operator listing for exact facilities.";
    if (/fare|price|cost|cheap/.test(q))
      return "BusLens can compare fares only when reliable provider data is available. Fares can change, so confirm the final price on the authorised provider's booking page.";
    if (/cancel|refund|change ticket/.test(q))
      return "Cancellation, refund and ticket-change rules depend on the operator or booking platform. Check the policy shown before payment, or contact the platform where the ticket was booked.";
    if (/login|account|profile|password/.test(q))
      return "Open the Account or Profile area from the BusLens navigation. Never share your password or OTP in this chat.";
    if (/support|human|contact|agent/.test(q))
      return "For account-specific or booking-specific help, use the support/contact details shown in BusLens or contact the authorised booking provider. This assistant cannot access private bookings.";
    if (/seat|availability|available/.test(q))
      return "Seat availability is reliable only when supplied by an authorised live provider integration. Please confirm availability on the provider's official booking flow.";
    if (/hello|hi|hey/.test(q))
      return "Hello! I can help with bus searches, bus types, fares, demo listings and general BusLens features. What would you like to know?";
    return "I don't have a verified answer for that yet. I can help with bus searches, bus types, fares, demo listings and basic BusLens features. For a specific booking, contact the authorised provider.";
  }
  function submitQuestion(value) {
    const question = value.trim();
    if (!question) return;
    addMessage(question, "user");
    addMessage(answer(question), "bot");
  }
  toggle.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
  });
  root.querySelector("#bl-chat-close").addEventListener("click", () => {
    panel.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    submitQuestion(input.value);
    input.value = "";
  });
  root.querySelectorAll(".bl-chat-suggestions button").forEach(button => {
    button.addEventListener("click", () => submitQuestion(button.textContent));
  });
})();
