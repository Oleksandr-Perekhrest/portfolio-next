export const CONTACT_FORM_OPEN_EVENT = "contactform:open";

export function openContactForm(): void {
    window.dispatchEvent(new CustomEvent(CONTACT_FORM_OPEN_EVENT));
}
