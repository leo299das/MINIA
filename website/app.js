function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function copyServerIp(ip = 'play.minemc.sbs') {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(ip).then(() => {
      showToast(`Copied server IP: ${ip}`);
    }).catch(() => {
      showToast(`Server IP: ${ip}`);
    });
  } else {
    showToast(`Server IP: ${ip}`);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-copy-ip]').forEach((btn) => {
    btn.addEventListener('click', () => copyServerIp(btn.getAttribute('data-copy-ip')));
  });
});
