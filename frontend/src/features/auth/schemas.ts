import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters.')
      .max(150, 'Username must be 150 characters or fewer.')
      .regex(
        /^[a-zA-Z0-9_.-]+$/,
        'Username may only contain letters, numbers, underscores, dots, and hyphens.',
      ),
    email: z.string().trim().email('Enter a valid email address.'),
    display_name: z
      .string()
      .trim()
      .max(120, 'Display name must be 120 characters or fewer.')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.'),
    password_confirm: z
      .string()
      .min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.password_confirm, {
    path: ['password_confirm'],
    message: 'Passwords do not match.',
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const updateProfileSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(120, 'Display name must be 120 characters or fewer.'),
  bio: z
    .string()
    .trim()
    .max(500, 'Bio must be 500 characters or fewer.'),
});

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z
      .string()
      .min(1, 'Current password is required.'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters.'),
    new_password_confirm: z
      .string()
      .min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ['new_password_confirm'],
    message: 'New passwords do not match.',
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
