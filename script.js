const buttons = document.querySelectorAll('.role-card');

const lastPage = localStorage.getItem('commutaiLastPage');
const currentRole = localStorage.getItem('commutaiCurrentRole');
if (currentRole && lastPage) {
  window.location.href = lastPage;
}

function toAbsUrl(relative) {
  // relative like "conductor/index.html" -> absolute using current host / current document base
  try {
    return new URL(relative, window.location.href).toString();
  } catch {
    return relative;
  }
}

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const target = button.dataset.target; // e.g. "conductor/index.html"
    const role = button.dataset.role;

    if (role) {
      localStorage.setItem('commutaiCurrentRole', role);
    }

    if (target) {
      const absTarget = toAbsUrl(target);
      localStorage.setItem('commutaiLastPage', absTarget);
      window.location.href = absTarget;
    }
  });
});

