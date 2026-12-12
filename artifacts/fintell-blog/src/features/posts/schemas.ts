import { z } from 'zod';

export const postEditorSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required.')
    .max(200, 'Title must be 200 characters or fewer.'),
  content: z
    .string()
    .max(100_000, 'Content must be 100,000 characters or fewer.'),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'Tag cannot be empty.')
        .max(40, 'Each tag must be 40 characters or fewer.'),
    )
    .max(10, 'You can add at most 10 tags.'),
});

export type PostEditorFormValues = z.infer<typeof postEditorSchema>;

export const publishPostSchema = postEditorSchema.refine(
  (data) => data.content.trim().length > 0,
  {
    path: ['content'],
    message: 'Article content cannot be blank when publishing.',
  },
);
