const AUTH_KEY = 'commutaiCurrentRole';
const PAGE_KEY = 'commutaiLastPage';

const AUTH_SCRIPT_URL = document.currentScript ? document.currentScript.src : null;
const AUTH_ROOT_URL = AUTH_SCRIPT_URL ? AUTH_SCRIPT_URL.replace(/auth\.js$/, '') : window.location.href.replace(/[^/]+$/, '');

function setRole(role) {
  if (!role) return;
  localStorage.setItem(AUTH_KEY, role);
}

function clearAuth() {
  localStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(PAGE_KEY);
}

function getRole() {
  return localStorage.getItem(AUTH_KEY);
}

function getLastPage() {
  return localStorage.getItem(PAGE_KEY);
}

function getRootUrl() {
  if (AUTH_SCRIPT_URL && AUTH_ROOT_URL) {
    return AUTH_ROOT_URL + 'index.html';
  }
  return window.location.href.replace(/[^/]+$/, 'index.html');
}

function detectPageRole() {
  const parts = window.location.pathname.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return null;
}

function attachAuthSubmit() {
  // Only persist role + last page. Navigation/state changes should be handled by each role app.
  document.addEventListener('submit', (event) => {
    const form = event.target.closest('form.auth-form');
    if (!form) return;
    const role = getRole() || detectPageRole();
    if (role) {
      setRole(role);
    }
    const pageUrl = window.location.pathname.split('/').slice(-2).join('/');
    if (pageUrl) {
      localStorage.setItem(PAGE_KEY, pageUrl);
    }
  });
}


function attachLogoutHandlers() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-logout]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    clearAuth();
    if (button.dataset.toast) {
      const toast = document.getElementById('toast');
      if (toast) {
        toast.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${button.dataset.toast}`;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2400);
      }
    }
    window.location.href = getRootUrl();
  });
}

function attachAuthSync() {
  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_KEY && event.newValue === null) {
      const root = getRootUrl();
      if (!window.location.href.endsWith('index.html')) {
        window.location.href = root;
      }
    }
  });
}

function initAuth() {
  attachAuthSubmit();
  attachLogoutHandlers();
  attachAuthSync();
}

initAuth();
