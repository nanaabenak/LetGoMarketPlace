export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Optional extra flags used by individual screens. */
  requiresVerification?: boolean;
  requiresAuth?: boolean;
};

export const initialFormState: FormState = { status: "idle" };

export function firstFieldError(state: FormState, field: string): string | undefined {
  return state.fieldErrors?.[field]?.[0];
}
