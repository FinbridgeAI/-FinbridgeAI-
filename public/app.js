'use strict';

(() => {
  const tr = document.documentElement.lang === 'tr';
  const menu = document.querySelector('.menu');
  const nav = document.querySelector('#nav');
  if (menu && nav) {
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') === 'true';
      menu.setAttribute('aria-expanded', String(!open));
      menu.setAttribute('aria-label', tr ? (open ? 'Menüyü aç' : 'Menüyü kapat') : (open ? 'Open navigation' : 'Close navigation'));
      nav.classList.toggle('open', !open);
    });
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      nav.classList.remove('open');
      menu.setAttribute('aria-expanded', 'false');
    }));
  }

  document.querySelectorAll('[data-lang]').forEach((link) => link.addEventListener('click', () => {
    try { localStorage.setItem('fbai-language', link.dataset.lang); } catch (_) {}
  }));
  if (location.pathname === '/' && !sessionStorage.getItem('langHandled')) {
    let preference = '';
    try { preference = localStorage.getItem('fbai-language') || ''; } catch (_) {}
    if (preference === 'tr' || (!preference && (navigator.language || '').toLowerCase().startsWith('tr'))) {
      sessionStorage.setItem('langHandled', '1');
      location.replace('/tr/');
      return;
    }
  }

  const $ = (id) => document.getElementById(id);
  const labels = tr ? {
    beyond: '13+ hafta', below: 'Tamponun altında', cross: (n) => `Tampon seviyesi ${n}. haftada aşılır`,
    intro: 'Bu örnek senaryoda nakit tamponu 13 hafta içinde aşılmıyor.', delay0: 'Gecikme yok', delay1: '1 hafta',
    delay: (n) => `${n} hafta`, week: (n) => `H${n}`,
    closed: 'Başvurular şu anda alınmıyor. Lütfen e-posta ile iletişime geçin.',
    received: 'Mesajınız alındı. Teşekkür ederiz.',
    failed: 'Başvuru gönderilemedi. Lütfen e-posta ile iletişime geçin.'
  } : {
    beyond: '13+ weeks', below: 'Below your cash buffer', cross: (n) => `Buffer crossed in week ${n}`,
    intro: 'Your cash buffer is not crossed within 13 weeks in this illustrative scenario.', delay0: 'No delay', delay1: '1 week',
    delay: (n) => `${n} weeks`, week: (n) => `W${n}`,
    closed: 'Enquiries are not being accepted right now. Please contact us by email.',
    received: 'Your enquiry was received. Thank you.',
    failed: 'Your enquiry could not be sent. Please contact us by email.'
  };

  const money = (amount) => `${amount < 0 ? '−' : ''}₺${new Intl.NumberFormat(tr ? 'tr-TR' : 'en-GB', { maximumFractionDigits: 0 }).format(Math.abs(Math.round(amount)))}`;
  function updateRunway() {
    const opening = Math.max(0, +$('openingCash').value || 0);
    const buffer = Math.max(0, +$('buffer').value || 0);
    const inflow = Math.max(0, +$('weeklyInflow').value || 0);
    const outflow = Math.max(0, +$('weeklyOutflow').value || 0);
    const delay = +$('delayWeeks').value;
    const stress = +$('stressPct').value / 100;
    const balances = [opening];
    let balance = opening;
    let crossing = opening < buffer ? 0 : null;
    let minimum = opening;
    for (let week = 1; week <= 13; week += 1) {
      balance += (week > delay ? inflow * (1 - stress) : 0) - outflow;
      balances.push(balance);
      minimum = Math.min(minimum, balance);
      if (crossing === null && balance < buffer) crossing = week;
    }
    $('runwayResult').textContent = crossing === null ? labels.beyond : (crossing === 0 ? labels.below : labels.cross(crossing));
    $('runwayExplanation').textContent = crossing === null ? labels.intro : (crossing === 0
      ? (tr ? 'Başlangıç bakiyesi seçtiğiniz tamponun altında.' : 'Your opening balance is already below the selected buffer.')
      : (tr ? `Bu örnek senaryoda bakiye ${crossing}. haftada seçilen tamponun altına düşüyor.` : `Your balance falls below the selected buffer in week ${crossing} in this illustrative scenario.`));
    $('minimumBalance').textContent = money(minimum);
    $('endingBalance').textContent = money(balances[13]);
    $('delayValue').textContent = delay === 0 ? labels.delay0 : (delay === 1 ? labels.delay1 : labels.delay(delay));
    $('stressValue').textContent = tr ? `%${Math.round(stress * 100)}` : `${Math.round(stress * 100)}%`;
    const low = Math.min(0, ...balances);
    const high = Math.max(1, ...balances);
    $('forecastChart').innerHTML = balances.slice(1).map((value, index) => `<li aria-label="${tr ? `${index + 1}. hafta, bakiye ${money(value)}` : `Week ${index + 1}, balance ${money(value)}`}" ><div class="barbox"><span class="bar${value < buffer ? ' risk' : ''}" style="height:${Math.max(8, Math.min(100, 12 + ((value - low) / (high - low)) * 82))}%"></span></div><label>${labels.week(index + 1)}</label></li>`).join('');
  }

  const runwayForm = $('runwayForm');
  if (runwayForm) {
    ['openingCash', 'buffer', 'weeklyInflow', 'weeklyOutflow', 'delayWeeks', 'stressPct'].forEach((id) => $(id).addEventListener('input', updateRunway));
    runwayForm.addEventListener('submit', (event) => event.preventDefault());
    updateRunway();
  }

  const pilotForm = $('pilotForm');
  if (pilotForm) {
    const submitButton = pilotForm.querySelector('button[type="submit"]');
    const status = $('pilotStatus');
    let accepting = false;
    let noticeReceipt = null;
    let idempotencyKey = null;
    fetch(`/api/enquiries/status?locale=${tr ? 'tr' : 'en'}`, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        const open = Boolean(result && result.accepting === true);
        if (open) {
          noticeReceipt = result.noticeReceipt;
          if (typeof noticeReceipt !== 'string' || !noticeReceipt) throw new Error('Notice receipt unavailable');
          accepting = true;
          submitButton.disabled = false;
          submitButton.textContent = tr ? 'Pilot başvurusu gönder' : 'Send pilot enquiry';
          const notice = $('pilotNotice');
          notice.replaceChildren(document.createTextNode(tr ? 'Göndermeden önce ' : 'Please read our '));
          const link = document.createElement('a');
          link.href = result.privacyNoticeUrl;
          link.textContent = tr ? 'gizlilik aydınlatma metnini' : 'privacy notice';
          notice.append(link, document.createTextNode(tr ? ' okuyun.' : ' before submitting.'));
        } else {
          status.textContent = labels.closed;
        }
      })
      .catch(() => { status.textContent = labels.closed; });

    pilotForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!accepting) { status.textContent = labels.closed; return; }
      submitButton.disabled = true;
      status.textContent = '';
      if (!idempotencyKey) idempotencyKey = crypto.randomUUID();
      const email = pilotForm.elements.email.value;
      const organization = pilotForm.elements.organization.value;
      const website = pilotForm.elements.website.value;
      try {
        const response = await fetch('/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
          body: JSON.stringify({ email, organization, website, locale: tr ? 'tr' : 'en', noticeReceipt })
        });
        if (response.status === 202) {
          status.textContent = labels.received;
          pilotForm.reset();
          idempotencyKey = null;
        } else {
          status.textContent = response.status === 503 || response.status === 429 ? labels.closed : labels.failed;
        }
      } catch (_) {
        status.textContent = labels.failed;
      } finally {
        submitButton.disabled = !accepting;
      }
    });
  }
  document.querySelectorAll('.year').forEach((node) => { node.textContent = new Date().getFullYear(); });
})();
