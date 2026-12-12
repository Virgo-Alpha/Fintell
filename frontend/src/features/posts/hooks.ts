import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServices } from '@/features/services/ServicesContext';
import type {
  CreatePostPayload,
  MyPostsQuery,
  PostListQuery,
  UpdatePostPayload,
} from '@/services';

export const postKeys = {
  all: ['posts'] as const,
  publishedLists: () => [...postKeys.all, 'published'] as const,
  publishedList: (query: PostListQuery) =>
    [...postKeys.publishedLists(), query] as const,
  mineAll: () => [...postKeys.all, 'mine'] as const,
  mineList: (query: MyPostsQuery) => [...postKeys.mineAll(), query] as const,
  details: () => [...postKeys.all, 'detail'] as const,
  detail: (slug: string) => [...postKeys.details(), slug] as const,
  tags: () => ['tags'] as const,
};

export function usePublishedPosts(query: PostListQuery) {
  const services = useServices();
  return useQuery({
    queryKey: postKeys.publishedList(query),
    queryFn: () => services.posts.listPublished(query),
  });
}

export function useMyPosts(query: MyPostsQuery, enabled = true) {
  const services = useServices();
  return useQuery({
    queryKey: postKeys.mineList(query),
    queryFn: () => services.posts.listMine(query),
    enabled,
  });
}

export function usePostDetail(slug: string | undefined) {
  const services = useServices();
  return useQuery({
    queryKey: postKeys.detail(slug ?? ''),
    queryFn: () => services.posts.getBySlug(slug!),
    enabled: Boolean(slug),
    retry: false,
  });
}

export function useTags() {
  const services = useServices();
  return useQuery({
    queryKey: postKeys.tags(),
    queryFn: () => services.tags.list(),
    staleTime: 30_000,
  });
}

export function useCreatePost() {
  const services = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePostPayload) => services.posts.create(payload),
    onSuccess: (created) => {
      queryClient.setQueryData(postKeys.detail(created.slug), created);
      queryClient.invalidateQueries({ queryKey: postKeys.mineAll() });
    },
  });
}

export function useUpdatePost() {
  const services = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      slug,
      payload,
    }: {
      slug: string;
      payload: UpdatePostPayload;
    }) => services.posts.update(slug, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(postKeys.detail(updated.slug), updated);
      queryClient.invalidateQueries({ queryKey: postKeys.publishedLists() });
      queryClient.invalidateQueries({ queryKey: postKeys.mineAll() });
      queryClient.invalidateQueries({ queryKey: postKeys.tags() });
    },
  });
}

export function useDeletePost() {
  const services = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => services.posts.delete(slug),
    onSuccess: (_void, slug) => {
      queryClient.removeQueries({ queryKey: postKeys.detail(slug) });
      queryClient.invalidateQueries({ queryKey: postKeys.publishedLists() });
      queryClient.invalidateQueries({ queryKey: postKeys.mineAll() });
      queryClient.invalidateQueries({ queryKey: postKeys.tags() });
      queryClient.invalidateQueries({ queryKey: ['authors'] });
    },
  });
}

export function usePublishPost() {
  const services = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => services.posts.publish(slug),
    onSuccess: (published) => {
      queryClient.setQueryData(postKeys.detail(published.slug), published);
      queryClient.invalidateQueries({ queryKey: postKeys.publishedLists() });
      queryClient.invalidateQueries({ queryKey: postKeys.mineAll() });
      queryClient.invalidateQueries({ queryKey: postKeys.tags() });
      queryClient.invalidateQueries({ queryKey: ['authors'] });
    },
  });
}

export function useUnpublishPost() {
  const services = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => services.posts.unpublish(slug),
    onSuccess: (unpublished) => {
      queryClient.setQueryData(postKeys.detail(unpublished.slug), unpublished);
      queryClient.invalidateQueries({ queryKey: postKeys.publishedLists() });
      queryClient.invalidateQueries({ queryKey: postKeys.mineAll() });
      queryClient.invalidateQueries({ queryKey: postKeys.tags() });
      queryClient.invalidateQueries({ queryKey: ['authors'] });
    },
  });
}
