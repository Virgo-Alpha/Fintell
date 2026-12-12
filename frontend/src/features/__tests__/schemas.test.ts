import { describe, expect, it, vi } from 'vitest';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@/features/auth/schemas';
import { postEditorSchema, publishPostSchema } from '@/features/posts/schemas';
import { applyServiceFieldErrors } from '@/lib/form-errors';
import { ServiceError } from '@/services/contracts';

describe('Zod validation schemas', () => {
  it('validates login and registration rules', () => {
    expect(loginSchema.safeParse({ username: '', password: '' }).success).toBe(
      false,
    );
    expect(
      loginSchema.safeParse({ username: 'elena_vance', password: 'secret' })
        .success,
    ).toBe(true);

    const mismatched = registerSchema.safeParse({
      username: 'new_writer',
      email: 'writer@example.com',
      display_name: 'New Writer',
      password: 'Password123!',
      password_confirm: 'Different123!',
    });
    expect(mismatched.success).toBe(false);

    const shortUser = registerSchema.safeParse({
      username: 'ab',
      email: 'bad-email',
      password: '123',
      password_confirm: '123',
    });
    expect(shortUser.success).toBe(false);
  });

  it('validates profile and password change schemas', () => {
    expect(
      updateProfileSchema.safeParse({
        display_name: 'Elena',
        bio: 'x'.repeat(501),
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        current_password: 'old',
        new_password: 'NewPassword123!',
        new_password_confirm: 'NewPassword123!',
      }).success,
    ).toBe(true);
  });

  it('allows empty content for drafts but requires non-blank content to publish', () => {
    expect(
      postEditorSchema.safeParse({
        title: 'My Draft',
        content: '',
        tags: ['design'],
      }).success,
    ).toBe(true);

    expect(
      publishPostSchema.safeParse({
        title: 'My Draft',
        content: '   ',
        tags: ['design'],
      }).success,
    ).toBe(false);

    expect(
      publishPostSchema.safeParse({
        title: 'Ready Post',
        content: 'Meaningful body text',
        tags: ['design'],
      }).success,
    ).toBe(true);
  });

  it('maps ServiceError field_errors onto React Hook Form setError', () => {
    const setError = vi.fn();
    const err = new ServiceError({
      status: 400,
      code: 'validation_error',
      message: 'Validation failed',
      fieldErrors: {
        title: ['Title is too long.'],
        unknown_field: ['Ignored'],
      },
    });

    const banner = applyServiceFieldErrors(err, setError, ['title', 'content']);
    expect(banner).toBe('Validation failed');
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith('title', {
      type: 'server',
      message: 'Title is too long.',
    });
  });
});
