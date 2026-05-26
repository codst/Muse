export type PlayMode = 'none' | 'all' | 'one' | 'shuffle';
export type SortMode = 'added' | 'title' | 'artist';

export interface Track {
  id: string;
  file: File;
  title: string;
  artist: string;
  album: string;
  artwork: string | null;
  thumbUrl: string;
  added: number;
  blobUrl?: string;
}
