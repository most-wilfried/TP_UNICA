export interface MixProject {
  id: string;
  ownerId?:string;sharedWith?:string[];visibility?:string;
  name: string;
  artist: string;
  genre: string;
  tags: string[];
  coverImageUrl: string;
  updatedAt: string;
  versions?: Array<{ number: number; savedAt?: string }>;
  settings?: { effects?: unknown };
}
