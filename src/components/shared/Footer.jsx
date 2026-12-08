/**
 * Footer - App-wide footer carrying the Creative Commons licence notice.
 * @module Footer
 */

/**
 * Footer with a precis of the CC BY-NC-SA 4.0 licence and the licence badge.
 */
export function Footer() {
  return (
    <footer className="app-footer">
      <a
        href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
        target="_blank"
        rel="noopener noreferrer"
        className="app-footer-licence-link"
      >
        <img
          src="/CC_BY_NC_SA.png"
          alt="Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International"
          className="app-footer-licence-badge"
        />
      </a>
      <p className="app-footer-text">
        OSP Hours Tracker is released under{' '}
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer">
          Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International
        </a>
        . You may share and adapt it with credit, for non-commercial use only,
        and any adaptation must carry the same licence.
      </p>
    </footer>
  );
}

export default Footer;
