export class SignupError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
