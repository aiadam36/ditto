import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Play, Square } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { NostrEvent } from '@nostrify/nostrify';

import { OcarinaStaff } from '@/components/OcarinaStaff';
import { useAuthor } from '@/hooks/useAuthor';
import { useOcarinaPlayback } from '@/hooks/useOcarinaPlayback';
import { useProfileUrl } from '@/hooks/useProfileUrl';
import { getDisplayName } from '@/lib/getDisplayName';
import { parseSong, type SongLink, type SongPost } from '@/lib/ocarinaSong';
import { tryNeventEncode } from '@/lib/safeNip19';
import { cn } from '@/lib/utils';

/** An ocarina song (kind 1853) in a feed or on its own page: its name, what it was made of, its staff, and a play button. */
export function OcarinaSongContent({ event, className }: { event: NostrEvent; className?: string }) {
  const song = useMemo(() => parseSong(event), [event]);
  if (!song) return null;
  return <OcarinaSongBody song={song} className={className} />;
}

function OcarinaSongBody({ song, className }: { song: SongPost; className?: string }) {
  const playback = useOcarinaPlayback();
  const { playing, heard } = playback;

  return (
    <div className={cn('mt-2 object-card p-3', className)}>
      <div className="flex items-center gap-3">
        <SongPlayButton song={song} playback={playback} />
        <div className="min-w-0 flex-1">
          {song.title && <p className="truncate font-semibold leading-snug">{song.title}</p>}
          {song.link && <SongMadeOf link={song.link} className="truncate text-sm text-muted-foreground" />}
        </div>
      </div>
      <OcarinaStaff notes={song.notes} current={playing ? heard - 1 : null} className="mt-3 h-28" />
    </div>
  );
}

/**
 * Plays or stops a song. Clicks and Enter/Space stay on the button, so it
 * works inside a clickable card (such as a quote) without opening it.
 */
export function SongPlayButton({ song, playback, size = 'md' }: {
  song: SongPost;
  playback: ReturnType<typeof useOcarinaPlayback>;
  size?: 'sm' | 'md';
}) {
  const intl = useIntl();
  const { play, stop, playing } = playback;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (playing) stop();
        else play(song);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      }}
      aria-label={playing
        ? intl.formatMessage({ id: 'ocarinaSong.stop', defaultMessage: 'Stop' })
        : intl.formatMessage({ id: 'ocarinaSong.play', defaultMessage: 'Play' })}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-safe:active:scale-95',
        size === 'sm' ? 'size-9' : 'size-11',
      )}
    >
      {playing
        ? <Square className={cn('fill-current', size === 'sm' ? 'size-3.5' : 'size-4')} />
        : <Play className={cn('ml-0.5 fill-current', size === 'sm' ? 'size-4' : 'size-5')} />}
    </button>
  );
}

/** Which word says what a kind of event is, for "made of …". */
function kindKey(kind: number | undefined): string {
  switch (kind) {
    case 0: return 'profile';
    case 1: return 'note';
    case 20: return 'photo';
    case 777: return 'spell';
    case 1111: return 'comment';
    case 1853: return 'song';
    case 3367: return 'colors';
    case 30023: return 'article';
    default: return 'other';
  }
}

/** What a song was made of, linked, and whose that was, credited. */
export function SongMadeOf({ link, className }: { link: SongLink; className?: string }) {
  const author = useAuthor(link.pubkey);
  const metadata = author.data?.metadata;
  const profileUrl = useProfileUrl(link.pubkey ?? '', metadata);
  const nevent = tryNeventEncode({ id: link.id, author: link.pubkey, kind: link.kind, relays: link.relay ? [link.relay] : undefined });
  const kind = kindKey(link.kind);

  const source = (chunks: React.ReactNode[]) => nevent
    ? <Link to={`/${nevent}`} onClick={(e) => e.stopPropagation()} className="text-foreground hover:underline">{chunks}</Link>
    : <>{chunks}</>;

  if (!link.pubkey) {
    return (
      <p className={className}>
        <FormattedMessage
          id="ocarinaSong.madeOfAnon"
          defaultMessage="Made of <source>{kind, select, profile {a profile} note {a post} photo {a photo} spell {a spell} comment {a comment} song {a song} colors {a color moment} article {an article} other {a post}}</source>"
          values={{ kind, source }}
        />
      </p>
    );
  }

  const name = getDisplayName(metadata);
  return (
    <p className={className}>
      <FormattedMessage
        id="ocarinaSong.madeOf"
        defaultMessage="Made of <source>{kind, select, profile {a profile} note {a post} photo {a photo} spell {a spell} comment {a comment} song {a song} colors {a color moment} article {an article} other {a post}}</source> by <who>{name}</who>"
        values={{
          kind,
          name,
          source,
          who: (chunks: React.ReactNode[]) => (
            <Link to={profileUrl} onClick={(e) => e.stopPropagation()} className="text-foreground hover:underline">{chunks}</Link>
          ),
        }}
      />
    </p>
  );
}
