(() => {
  const dialog = document.getElementById("inviteDetailsDialog");
  const openButton = document.getElementById("openInviteDetails");
  const closeButton = dialog?.querySelector("[data-close-invite-details]");
  if (!dialog || !openButton || !closeButton) return;

  const close = () => {
    if (dialog.open) dialog.close();
  };

  openButton.addEventListener("click", () => {
    if (!dialog.open) dialog.showModal();
  });
  closeButton.addEventListener("click", close);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("cancel", () => {
    // Native Escape handling is retained; focus returns to the launcher.
  });
})();
