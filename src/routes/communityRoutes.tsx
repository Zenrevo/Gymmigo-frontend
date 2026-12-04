import { Navigate, Route } from 'react-router-dom';
import {
  ArchivePage, BlockedPage, ChallengeFormPage, ChallengePage, CollectionPage, CommunityEditProfilePage, CommunityPrivacyPage, CommunityProfilePage, CreatePage,
  DiscoverPage, EventFormPage, EventPage, EventsPage, FeedPage, FollowRequestsPage, HiddenWordsPage, HighlightEditPage, HighlightViewerPage, PeopleListPage,
  PostPage, SavedPage, StoryCreatePage, StoryViewerPage, TagInboxPage,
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
    <Route path="community/stories" element={<StoryViewerPage />} />
    <Route path="community/stories/new" element={<StoryCreatePage />} />
    <Route path="community/highlights/new" element={<HighlightEditPage />} />
    <Route path="community/highlights/:highlightId" element={<HighlightViewerPage />} />
    <Route path="community/highlights/:highlightId/edit" element={<HighlightEditPage />} />
    <Route path="community/privacy" element={<CommunityPrivacyPage />} />
    <Route path="community/edit-profile" element={<CommunityEditProfilePage />} />
    <Route path="community/requests" element={<FollowRequestsPage />} />
    <Route path="community/people/:list" element={<PeopleListPage />} />
    <Route path="community/hidden-words" element={<HiddenWordsPage />} />
    <Route path="community/saved" element={<SavedPage />} />
    <Route path="community/saved/:collectionId" element={<CollectionPage />} />
    <Route path="community/archive" element={<ArchivePage />} />
    <Route path="community/tags" element={<TagInboxPage />} />
  </>
);
