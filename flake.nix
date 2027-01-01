{
  description = "Manceinion development environment";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
    in
    {
      devShells = forAllSystems (system:
        let
          pkgs = import nixpkgs { inherit system; };
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              # Node.js / Package manager (Next.js + TypeScript)
              nodejs_22
              pnpm

              # PostgreSQL 15+ (pg_trgm 拡張を含む)
              postgresql_16

              # Supabase CLI (マイグレーション・database.types.ts 生成用)
              supabase-cli
            ];

            shellHook = ''
              echo "Manceinion devShell loaded"
              echo "  node:     $(node --version)"
              echo "  pnpm:     $(pnpm --version)"
              echo "  psql:     $(psql --version)"
              echo "  supabase: $(supabase --version)"
            '';
          };
        });
    };
}
