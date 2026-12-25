// "asha@gmail.com" as "as•••@gmail.com". Being in the list already hints at diabetes, so lists
// show too little of an address to write to it.
export function shortEmail(email) {
  const at = email.lastIndexOf('@');
  const shown = Math.min(2, Math.max(1, at - 1));
  return `${email.slice(0, shown)}•••${email.slice(at)}`;
}
