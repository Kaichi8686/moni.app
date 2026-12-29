@AGENTS.md

# moni 引き継ぎ

秘密情報（パスワード、APIキー、`.env.local` の中身、データベースの書き出し）は、このファイルにも GitHub にも書かない。

## アプリの概要

moni は、学生のアイデアを実行と記録につなげる Web アプリです。画面は日本語が基本で、英語表示もあります。

- 未ログインの人は最初の案内ページを見る
- ログイン後の入口はプロジェクト一覧（`/projects`）
- 主な機能: プロフィール、探す、アイデア、メッセージ、プロジェクト（概要、課題、ロードマップ、ホワイトボード、資料、チャット、募集）、文化祭シフト（`/bunkasai`）

公開サイトの例として、ドキュメントには `https://dream-spark-pro.vercel.app` が書かれています。実際の本番 URL は Vercel のプロジェクト設定で確認してください。

## 構成

- このフォルダが現行の moni 本体です。GitHub 名は `Kaichi8686/moni.app`
- 以前の `dream-spark-pro` という入れ子フォルダは廃止済み
- フレームワーク: Next.js 16（App Router）、React 19、TypeScript
- 画面: `src/app/`
- 共通処理: `src/lib/`、`src/components/`
- DB 用 SQL: `supabase/`（`schema.sql` と `apply_*.sql`）
- 説明資料: `docs/`、`README.md`
- Cursor のルール: `.cursor/rules/canonical-app.mdc` と `AGENTS.md`

主な画面の場所:

- `/` 入口
- `/login` ログイン
- `/projects` プロジェクト一覧
- `/discover` 探す
- `/idea` アイデア
- `/messages` メッセージ
- `/profile` プロフィール
- `/bunkasai` 文化祭シフト（ログイン不要）

## 起動方法（Mac）

プロジェクトフォルダで実行します。

```bash
npm install
cp .env.example .env.local
```

`.env.local` に、手元の Mac か Vercel の Environment Variables から値を入れます。値をチャットや GitHub に貼らないでください。

最低限、アプリを開くには次が必要です。

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

そのあと:

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

確認用:

```bash
npm run lint
npm run typecheck
npm run build
```

## 連携サービス

- GitHub: コードの置き場。リポジトリは `Kaichi8686/moni.app`
- Vercel: 公開サイト。`main` への push で本番デプロイされる想定なので、引き継ぎ作業は `main` 以外のブランチで行う
- Supabase: ログイン、データベース、Storage。プロジェクト名は `moni`、リージョンは東京（`ap-northeast-1`）
- アプリ内の AI: OpenAI、Gemini、Anthropic。キーが無い機能は動かないか、別のキーに切り替わる
- 通話: Daily
- メール: Resend
- 通知: Web Push（VAPID）

データは端末ではなく Supabase にあります。GitHub のコードを開いただけでは、ユーザーや投稿のデータは手元にコピーされません。

## Cursor のルール

- 作業場所はこのフォルダだけ
- `npm` / `vercel` / `git` はここで実行する
- 詳細は `AGENTS.md` と `.cursor/rules/canonical-app.mdc`
- `.env*` は Git に入れない。見本の `.env.example` だけ追跡する

## 作業中の内容と残りのタスク

2026-12-29 時点の `main` は GitHub の `origin/main` と同じで、未保存の変更はありませんでした。

残っていること:

- Mac 上のプロジェクトを `~/app-backup-2026-12-29/` にコピーする
- Mac の `.env.local` を、GitHub に上げずに安全な場所へ控える
- Supabase の公式ダンプ（ロール、構造、データ）を、データベースのパスワードを使って取り直す。今回の書き出しは読み取り SQL による JSON で、公式の `supabase db dump` ではない
- Storage のファイル本体をダッシュボードから保存する（`post-images` と `festival-shift`）
- Vercel の Environment Variables を画面で確認し、名前と値を Mac 側に控える
- 開いている Pull Request が多数ある。新しい作業を始める前に、どれを残すか確認する。勝手にマージしない

やってはいけないこと:

- `supabase db reset`、`supabase db push`
- `git reset --hard`、`git clean`、`git push --force`
- 本番データベースや Vercel 設定の変更（明示的に頼まれた場合を除く）
- 秘密情報やデータベース書き出しを GitHub に上げること
