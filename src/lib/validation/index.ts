import * as z from "zod";

export const SigninValidation = z.object({
  identifier: z.string().trim().min(1, { message: "Enter your email or username." }),
  password: z.string().min(1, { message: "Enter your password." }),
});
