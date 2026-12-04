import { Archive, Bookmark, Check, Eye, EyeOff, MessageSquareOff, MessageSquare, Pencil, Pin, Plus, Shield, UserMinus, Users, VolumeX, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { communityApi, type Post } from '../../api/community';
import type { SheetAction } from '../../components/community/SafetySheet';
import { useToast } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../utils/api';
import { communityKeys, useCommunityAction, usePostTools } from './hooks';
import { communitySheets } from './sheets';

/** Builds the "…" menu for a post: owner tools (edit, pin, archive, hide likes, comments, delete) or viewer tools (save, tags, mute, restrict, report, block). */
export function usePostMenu() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const me = user?.id;
  const tools = usePostTools();
  const run = useCommunityAction();

  return (p: Post, opts: { onDeleted?: () => void } = {}) => {
    const actions: SheetAction[] = [];
    const myTag = p.people_tags?.find(t => t.user_id === me);
    const invited = p.collab_invite?.status === 'invited' && !p.collab_invite.user_id;
    if (invited) {
      actions.push({ key: 'collab-yes', icon: Check, title: 'Accept co-author invite', subtitle: 'Shows on your profile too', onPress: () => tools.collab(p, true) });
      actions.push({ key: 'collab-no', icon: XCircle, title: 'Decline invite', onPress: () => tools.collab(p, false) });
    }
    if (p.is_mine) {
      actions.push({ key: 'edit', icon: Pencil, title: 'Edit', subtitle: 'Caption, tags, gym, music, photo order', onPress: () => navigate(`/app/community/new?edit=${encodeURIComponent(p.id)}`) });
      if (!p.archived) actions.push({ key: 'pin', icon: Pin, title: p.pinned ? 'Unpin from profile' : 'Pin to your profile', onPress: () => tools.pin(p) });
      actions.push({ key: 'archive', icon: Archive, title: p.archived ? 'Show on profile' : 'Archive', subtitle: p.archived ? undefined : 'Hide it from everyone but you', onPress: () => tools.archive(p) });
      actions.push({ key: 'likes', icon: p.likes_hidden ? Eye : EyeOff, title: p.likes_hidden ? 'Show like count' : 'Hide like count', onPress: () => tools.hideLikes(p) });
      actions.push({
        key: 'comments',
        icon: p.comment_policy === 'off' ? MessageSquare : MessageSquareOff,
        title: p.comment_policy === 'off' ? 'Turn on commenting' : 'Turn off commenting',
        onPress: () => tools.commentPolicy(p, p.comment_policy === 'off' ? 'everyone' : 'off'),
      });
    } else {
      actions.push(
        p.saved_by_me
          ? { key: 'unsave', icon: Bookmark, title: 'Remove from saved', onPress: () => tools.unsave(p) }
          : { key: 'save', icon: Bookmark, title: 'Save', subtitle: 'Only you can see what you save', onPress: () => tools.save(p) },
      );
      actions.push({ key: 'collection', icon: Plus, title: 'Save to collection…', onPress: () => communitySheets.set({ save: p }) });
      if (myTag?.pending) actions.push({ key: 'approve', icon: Check, title: 'Show on my Tagged tab', onPress: () => tools.approveTag(p) });
      if (myTag) actions.push({ key: 'untag', icon: XCircle, title: 'Remove me from this post', onPress: () => tools.removeTag(p) });
      actions.push({ key: 'mute', icon: VolumeX, title: `Mute ${p.author.name}`, subtitle: 'They won’t know', onPress: () => communitySheets.set({ mute: { userId: p.author.user_id, name: p.author.name } }) });
      actions.push({
        key: 'restrict',
        icon: Shield,
        title: `Restrict ${p.author.name}`,
        subtitle: 'Their new comments on your posts are seen only by them',
        onPress: () => void run(() => communityApi.setRestrict(p.author.user_id, true), { title: 'Restricted', message: 'Undo from their profile or Community privacy.' }),
      });
    }
    communitySheets.set({
      menu: {
        type: 'post',
        id: p.id,
        userId: p.author.user_id,
        userName: p.author.name,
        mine: p.is_mine,
        actions,
        onDelete: async () => {
          try {
            await communityApi.deletePost(p.id);
            qc.invalidateQueries({ queryKey: communityKeys.all });
            toast({ tone: 'success', title: 'Post deleted' });
            opts.onDeleted?.();
          } catch (e) {
            toast({ tone: 'error', title: 'Couldn’t delete', message: getApiErrorMessage(e) });
          }
        },
      },
    });
  };
}

/** Profile "…" menu actions for someone else (Training circle, mute, restrict, remove follower). */
export function profileActions(
  p: { user_id: string; name: string; in_my_circle?: boolean; muted?: { posts: boolean; stories: boolean }; restricted?: boolean; follows_you?: boolean },
  run: ReturnType<typeof useCommunityAction>,
): SheetAction[] {
  const muted = !!(p.muted?.posts || p.muted?.stories);
  const out: SheetAction[] = [
    {
      key: 'circle',
      icon: Users,
      title: p.in_my_circle ? 'Remove from Training circle' : 'Add to Training circle',
      subtitle: 'Your close-friends list for posts and stories',
      onPress: () => void run(() => communityApi.setCircle(p.user_id, !p.in_my_circle), { title: p.in_my_circle ? 'Removed from your circle' : 'Added to your Training circle' }),
    },
    {
      key: 'mute',
      icon: VolumeX,
      title: muted ? 'Unmute' : 'Mute posts and stories',
      onPress: () => void run(() => (muted ? communityApi.unmute(p.user_id) : communityApi.mute(p.user_id, true, true)), { title: muted ? 'Unmuted' : 'Muted' }),
    },
    {
      key: 'restrict',
      icon: Shield,
      title: p.restricted ? 'Unrestrict' : 'Restrict',
      subtitle: p.restricted ? undefined : 'Their comments on your posts are seen only by them',
      onPress: () => void run(() => communityApi.setRestrict(p.user_id, !p.restricted), { title: p.restricted ? 'Unrestricted' : 'Restricted' }),
    },
  ];
  if (p.follows_you) {
    out.push({
      key: 'remove',
      icon: UserMinus,
      title: 'Remove follower',
      destructive: true,
      onPress: () => void run(() => communityApi.removeFollower(p.user_id), { title: 'Follower removed', message: 'They aren’t told.' }),
    });
  }
  return out;
}
