# Manceinion — Hogwarts Archives

複数人の創作者が安全にキャラクター設定・英国学年度・タイムラインを共有管理できる Web アプリケーション。

## 技術スタック

- **Frontend**: Next.js (App Router / React / TypeScript) + Tailwind CSS
- **Database / Auth**: Supabase (PostgreSQL 15+, `pg_trgm`, Row Level Security, Supabase Auth)
- **Testing**: Vitest
- **Hosting**: Vercel + Supabase Cloud
- **Dev Environment**: Nix (`flake.nix`)

## 開発環境のセットアップ

```bash
# Nix 開発シェルに入る（初回は flake.nix が Git 追跡済みである必要があります）
nix develop

# 依存関係のインストール
npm install

# 環境変数ファイルを準備し、Supabase の Project URL と Publishable Key を設定
cp .env.example .env.local
```

## 主なコマンド

```bash
npm run dev        # 開発サーバー起動
npm run build      # 本番ビルド確認
npm run test       # Vitest ユニットテスト実行
npm run typecheck  # TypeScript 型チェック
```

## 設計ドキュメント

- [要件定義書](Documents/requirements_specification.md)
- [概念データモデル](Documents/conceptual_design.md)
- [技術選定・アーキテクチャ](Documents/technical_specification.md)
