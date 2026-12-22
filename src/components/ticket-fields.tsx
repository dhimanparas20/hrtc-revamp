"use client";

import { MOBILE_PATTERN, TICKET_PATTERN } from "@/lib/hrtc/ticket-forms";
import { Field } from "./field";

export interface TicketInput { ticket: string; mobile: string }

export function checkTicket({ ticket, mobile }: TicketInput) {
  const errors: Partial<TicketInput> = {};
  if (!TICKET_PATTERN.test(ticket)) errors.ticket = "Enter the ticket number from your HRTC message";
  if (!MOBILE_PATTERN.test(mobile)) errors.mobile = "Enter the 10-digit mobile number used to book";
  return errors;
}

export function focusFirstError(form: HTMLFormElement, errors: object) {
  const first = Object.keys(errors)[0];
  if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  return Boolean(first);
}

export function TicketFields({ value, errors, onChange }: { value: TicketInput; errors: Partial<TicketInput>; onChange: (v: TicketInput) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Ticket number" name="ticket" value={value.ticket} error={errors.ticket} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={25}
        onChange={(v) => onChange({ ...value, ticket: v.trim().toUpperCase() })} />
      <Field label="Mobile number" name="mobile" value={value.mobile} error={errors.mobile} inputMode="numeric" autoComplete="tel-national" maxLength={10}
        onChange={(v) => onChange({ ...value, mobile: v.replace(/\D/g, "") })} />
    </div>
  );
}
