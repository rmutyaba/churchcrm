/**
 * People Dashboard — Email collection and dropdown initialization
 *
 * Fetches mailing email lists from /api/people/emails and populates
 * email action dropdowns with mailto: links for "All People" and per-role selections.
 */

document.addEventListener("DOMContentLoaded", () => {
  const emailActionsContainer = document.getElementById("people-email-actions");
  if (!emailActionsContainer) {
    return;
  }
  const labelAll = emailActionsContainer.getAttribute("data-label-all") || "All People";

  function escapeForAttribute(str: string): string {
    return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  }

  function buildMenuItems(emails: string[], prefix: string): string {
    const encoded = emails.map((e) => encodeURIComponent(e)).join(",");
    const escaped = escapeForAttribute(encoded);
    return `<a class="dropdown-item" href="${prefix}${escaped}" target="_blank" rel="noopener noreferrer">${window.CRM?.escapeHtml?.(labelAll) || labelAll}</a>`;
  }

  function buildRoleItems(byRole: Record<string, string[]>, prefix: string): string {
    let html = '<div class="dropdown-divider"></div>';
    Object.entries(byRole).forEach(([role, roleEmails]) => {
      const encoded = roleEmails.map((e) => encodeURIComponent(e)).join(",");
      const escaped = escapeForAttribute(encoded);
      const escapedRole = window.CRM?.escapeHtml?.(role) || role;
      html += `<a class="dropdown-item" href="${prefix}${escaped}" target="_blank" rel="noopener noreferrer">${escapedRole}</a>`;
    });
    return html;
  }

  fetch(`${window.CRM?.root || ""}/api/people/emails`, { credentials: "same-origin" })
    .then((r) => r.json())
    .then((data: { all: string[]; byRole: Record<string, string[]> }) => {
      if (!data.all || data.all.length === 0) {
        return;
      }

      const emailAllMenu = document.getElementById("email-all-menu");
      const emailBccMenu = document.getElementById("email-bcc-menu");

      if (emailAllMenu) {
        emailAllMenu.innerHTML = buildMenuItems(data.all, "mailto:") + buildRoleItems(data.byRole, "mailto:");
      }
      if (emailBccMenu) {
        emailBccMenu.innerHTML = buildMenuItems(data.all, "mailto:?bcc=") + buildRoleItems(data.byRole, "mailto:?bcc=");
      }

      emailActionsContainer?.classList.remove("d-none");
    })
    .catch((err) => console.error("Failed to load emails:", err));
});
