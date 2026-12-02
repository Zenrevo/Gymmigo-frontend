import { Navigate, Route } from 'react-router-dom';
import {
  BlockedPage, ChallengeFormPage, ChallengePage, CommunityProfilePage, CreatePage, DiscoverPage, EventFormPage, EventPage, EventsPage, FeedPage, PostPage,
} from './communityPages';

/** Community mode (its own navigation; children of the /app layout route). */
export const communityRoutes = (
  <>
    <Route path="community" element={<FeedPage />} />
    <Route path="community/discover" element={<DiscoverPage />} />
    <Route path="community/new" element={<CreatePage />} />
    <Route path="community/p/:postId" element={<PostPage />} />
    <Route path="community/events" element={<EventsPage section="events" />} />
    <Route path="community/events/new" element={<EventFormPage />} />
    <Route path="community/e/:eventId" element={<EventPage />} />
    <Route path="community/e/:eventId/edit" element={<EventFormPage />} />
    <Route path="community/challenges" element={<EventsPage section="challenges" />} />
    <Route path="community/challenges/new" element={<ChallengeFormPage />} />
    <Route path="community/c/:challengeId" element={<ChallengePage />} />
    <Route path="community/u/:userId" element={<CommunityProfilePage />} />
    <Route path="community/me" element={<Navigate to="/app/community/u/me" replace />} />
    <Route path="community/blocked" element={<BlockedPage />} />
  </>
);
