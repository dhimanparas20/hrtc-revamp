import type { HrtcForm } from "./ticket-forms";

/** Posts from the visitor's browser to HRTC, so the values skip our server and the address bar. */
export function postForm({ action, fields }: HrtcForm, target = "_blank"): void {
  const form = document.createElement("form");
  form.method = "post";
  form.action = action;
  form.target = target;
  for (const [name, value] of fields) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
  form.remove();
}
