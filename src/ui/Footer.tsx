const LICENSE_URL = 'https://github.com/defendeggu/mamba-web/blob/main/LICENSE';

export function Footer() {
  return (
    <footer className="footer">
      <span>Version {__APP_VERSION__}</span>
      <span aria-hidden="true">·</span>
      <span>created by Adrian S. and Anthropic Claude</span>
      <span aria-hidden="true">·</span>
      <a className="footer__link" href={LICENSE_URL} target="_blank" rel="noreferrer">
        MIT-Lizenz
      </a>
    </footer>
  );
}
