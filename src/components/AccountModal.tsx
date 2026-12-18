/** Shared modal: login/sign-up, My Account, My Orders and checkout. */
const AccountModal = () => (
  <>
    <div id="modal" hidden data-lenis-prevent><div className="m-card" id="mCard" role="dialog" aria-modal="true" aria-labelledby="mTitle"><button className="x" id="mClose" aria-label="Close">×</button><div id="mBody"></div></div></div>
  </>
);

export default AccountModal;
