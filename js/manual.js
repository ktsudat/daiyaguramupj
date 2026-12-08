
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());

  gtag('config', 'G-7NXGM4GVZP');



const THEME_KEY = 'diastar_theme';
function setTheme(t) {
  document.body.setAttribute('data-theme', t);
  localStorage.setItem(THEME_KEY, t);
}
(function(){ const saved = localStorage.getItem(THEME_KEY) || 'light'; setTheme(saved); })();

const hamburgerBtn = document.getElementById('hamburgerBtn');
const mobileNav    = document.getElementById('mobileNav');
hamburgerBtn.addEventListener('click', () => {
    const isOpen = hamburgerBtn.classList.toggle('open');
    mobileNav.style.display = isOpen ? 'flex' : 'none';
});
