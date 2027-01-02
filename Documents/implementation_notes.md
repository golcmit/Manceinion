# Implementation Notes (Phase 1)

本ドキュメントは、Manceinion（Hogwarts Archives）の Phase 1 実装内容・構成・運用上の注意点をまとめた実装メモです。

## 1. 現在のステータス

- **本番環境**: Vercel（フロントエンド） + Supabase Cloud（PostgreSQL / Auth）で稼働確認済み
- **実装済み範囲（Phase 1 Must 要件）**:
  - Google OAuth / Discord OAuth による認証(マジックリンク機能は削除)
  - オーナーシップ制御付きキャラクター＆杖の CRUD
  - 英国学年度ドメイン計算エンジン（9月1日境界・ハーマイオニー型検証済み）
  - 表記揺れ吸収検索・所属寮(OR)/血統/作者フィルタ・タイムライン在籍検索・同時期在学者表示
  - `Muggle` / `Squib` に対する血統整合性制約（UI + Server Action + DB トリガー/CHECK 制約の三層防御）

---

## 2. ディレクトリ・ファイル構成

| パス | 役割 |
| :--- | :--- |
| `flake.nix` | Nix 開発シェル（`nodejs_22`, `pnpm`, `postgresql_16`, `supabase-cli`） |
| `supabase/migrations/0001_initial_schema.sql` | 初期スキーマ（`pg_trgm`, ENUM, `users`/`wands`/`characters`, トリガー, RLS） |
| `supabase/migrations/0002_grant_authenticated_privileges.sql` | `authenticated` ロールへのテーブル・関数 `GRANT` 権限付与と既存ユーザー補完 |
| `supabase/migrations/0003_add_pending_role_enum.sql` | `user_role` ENUM への `'Pending'` 追加 |
| `supabase/migrations/0004_pending_rls_and_profile_init.sql` | 新規ユーザー初期ロールの `Pending` 化、`is_profile_initialized` 追加、RLS 引き締め |
| `supabase/migrations/0005_families_master.sql` | 家系マスタ `families` テーブル新設、`characters.family_id` 紐付け＆既存データ移行 |
| `supabase/migrations/0006_security_hardening.sql` | `anon`/`PUBLIC` 権限剥奪、`Pending` 秘匿、杖の1対1所有整合性＆自動掃除トリガー、DB文字数制約 |
| `src/lib/domain/school-year.ts` | 英国学年度計算・世代双方向算出・在籍状況・同時期在籍・血統正規化（純粋関数） |
| `src/lib/domain/school-year.test.ts` | Vitest ユニットテスト（12ケース） |
| `src/lib/supabase/database.types.ts` | PostgreSQL スキーマと対応する TypeScript 型定義 |
| `src/lib/supabase/client.ts` / `server.ts` | ブラウザ用・サーバー用 Supabase SSR クライアント |
| `src/lib/supabase/action-helpers.ts` | Server Action 共通の認証チェック・安全な DB エラー変換ヘルパー |
| `src/proxy.ts` | Next.js 16 Proxy による Supabase セッション Cookie の自動リフレッシュ |
| `src/app/login/page.tsx` | ログイン画面（Google OAuth / Discord OAuth） |
| `src/app/pending/page.tsx` | 仮登録完了（承認待ち）画面（UUID 表示・コピー・状態再確認） |
| `src/app/auth/callback/route.ts` | OAuth (`code`) コールバック処理 |
| `src/app/auth/signout/route.ts` | ログアウト処理 |
| `src/app/actions/characters.ts` | キャラクター・杖の CRUD およびプロフィール更新用 Server Actions |
| `src/app/actions/families.ts` | 家系マスタの CRUD 用 Server Actions |
| `src/app/page.tsx` | メイン画面（RSC による認証・承認ロールチェックと初期データ取得） |
| `src/components/CharacterExplorer.tsx` | 検索・ファセット絞り込み・タイムライン検索・一覧＆詳細分割ビュー |
| `src/components/CharacterFormModal.tsx` | 新規登録・編集モーダル（生年月日自動算出・世代逆算・血統ロック・家系選択/簡易追加） |
| `src/components/DisplayNameModal.tsx` | 承認後初回ログイン時の表示名設定＆ヘッダーからの表示名変更モーダル |
| `src/components/FamilyMasterModal.tsx` | 家系マスタの一覧・検索・登録・編集・削除モーダル |
| `src/components/PendingApprovalCard.tsx` | `/pending` ページの仮登録案内カード |
| `src/app/globals.css` | モノトーン・ダーク基調＆各寮アクセントカラーのデザイントークン（`Cormorant Garamond` + `Inter` / `Noto Sans JP`） |

---

## 3. 環境変数

ローカルでは `.env.local`（Git 除外済み）、本番では Vercel の Environment Variables に以下を設定します。

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase のベース URL（例: `https://<project-ref>.supabase.co`。**末尾に `/rest/v1/` は付けない**）
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase の Publishable Key（`sb_publishable_...`）

---

## 4. ハマりポイント・運用メモ

1. **PostgreSQL のテーブル `GRANT` 権限（`42501 permission denied`）**
   - PostgreSQL は RLS ポリシーの評価より先にロールのテーブル権限（`GRANT`）を検証する。
   - Supabase の SQL Editor で新規作成したテーブルには `authenticated` ロールの `GRANT` が自動付与されない場合があるため、`0002_grant_authenticated_privileges.sql` のように明示的に `GRANT` し、必要に応じて `NOTIFY pgrst, 'reload schema';` で PostgREST のキャッシュを再読み込みする。
2. **認証方式の方針（Google / Discord OAuth に統一）**
   - Supabase 標準 SMTP の送信制限（1時間あたり約2通）やカスタム SMTP 管理の手間を避けるため、メール/マジックリンク認証は廃止し **Google OAuth / Discord OAuth** のみに統一している。
   - Discord OAuth を使うには、Discord Developer Portal でアプリケーションを作成し、OAuth2 の Redirects に `https://<project-ref>.supabase.co/auth/v1/callback` を登録した上で、Supabase ダッシュボードの **Authentication → Providers → Discord** に Client ID / Client Secret を設定する。
3. **新規ユーザー承認とロール付与（`Pending` → `Creator` / `Admin`）**
   - 新規サインアップユーザーはトリガー `handle_new_auth_user()` により自動で `public.users` に `role = 'Pending'`, `display_name = '未設定'`, `is_profile_initialized = false` として作成され、`/pending` 以外のデータ閲覧・操作が遮断される。
   - 本登録・管理者付与は Supabase ダッシュボードの **Table Editor → `users`** で該当ユーザーの `role` を `Creator` または `Admin` に変更する。承認後、初回アクセス時に表示名設定モーダルが表示される。
4. **Supabase Auth の URL 設定**
   - `Authentication → URL Configuration` の **Site URL** に本番 URL、**Redirect URLs** に `https://<domain>/auth/callback` と `http://localhost:3000/auth/callback` を登録しておく。
5. **Nix 開発シェルの起動（sha256 Git リポジトリ対応）**
   - リポジトリが sha256 オブジェクト形式のため、`nix develop` の代わりに `nix develop path:.` を使用する（例: `nix develop path:. --command pnpm dev`）。

---

## 5. 今後の拡張候補

- **Phase 1 磨き込み**: 原作主要事件年表の対照表示
- **Phase 2**: 人物間の関係性（有向グラフ構造）と相関図機能
