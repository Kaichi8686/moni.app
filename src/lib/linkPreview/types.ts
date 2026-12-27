export type LinkPreview = {
  title: string;
  siteName: string;
  /** 縮小した写真（data URL）。相手のサイトに読む人の端末から直接つながないため、サーバーで取っておく */
  image?: string;
};
