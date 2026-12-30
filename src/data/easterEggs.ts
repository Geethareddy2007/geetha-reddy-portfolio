/**
 * Editable configuration for the 4 hidden Easter eggs inside the GIGI 3D room.
 * Customize any text, caption, or photograph URL here without touching 3D scene code.
 */

export interface StickyNoteConfig {
  message: string;
}

export interface BookmarkConfig {
  note: string;
  attribution: string;
}

export interface PolaroidConfig {
  /**
   * Existing approved personal photograph from project assets.
   * Set to null (or empty string) to display the neutral replaceable placeholder frame.
   */
  imageUrl: string | null;
  caption: string;
}

export const EASTER_EGG_CONFIG: {
  stickyNote: StickyNoteConfig;
  bookmark: BookmarkConfig;
  polaroid: PolaroidConfig;
} = {
  stickyNote: {
    message: "You're doing better than you think. Keep going.",
  },
  bookmark: {
    note: 'Between these pages: read slowly, stay curious, and keep making quiet progress on things you love.',
    attribution: '— a little reading note',
  },
  polaroid: {
    imageUrl: '/assets/aistudio/image_0282d2b3.jpg',
    caption: 'quiet golden hour',
  },
};
