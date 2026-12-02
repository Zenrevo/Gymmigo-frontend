import { lazy } from 'react';

export const FeedPage = lazy(() => import('../pages/Community/FeedPage'));
export const DiscoverPage = lazy(() => import('../pages/Community/DiscoverPage'));
export const CreatePage = lazy(() => import('../pages/Community/CreatePage'));
export const PostPage = lazy(() => import('../pages/Community/PostPage'));
export const EventsPage = lazy(() => import('../pages/Community/EventsPages').then(m => ({ default: m.EventsPage })));
export const EventPage = lazy(() => import('../pages/Community/EventsPages').then(m => ({ default: m.EventPage })));
export const EventFormPage = lazy(() => import('../pages/Community/EventsPages').then(m => ({ default: m.EventFormPage })));
export const ChallengePage = lazy(() => import('../pages/Community/ChallengePages').then(m => ({ default: m.ChallengePage })));
export const ChallengeFormPage = lazy(() => import('../pages/Community/ChallengePages').then(m => ({ default: m.ChallengeFormPage })));
export const CommunityProfilePage = lazy(() => import('../pages/Community/ProfilePages').then(m => ({ default: m.CommunityProfilePage })));
export const BlockedPage = lazy(() => import('../pages/Community/ProfilePages').then(m => ({ default: m.BlockedPage })));
