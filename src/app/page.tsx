export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-xs tracking-[0.3em] uppercase text-gold/80">
        Hogwarts Archives
      </p>
      <h1 className="mt-3 font-serif text-4xl font-semibold tracking-wider text-gold sm:text-5xl">
        Manceinion
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
        英国学年度ルールとオーナーシップ制御を備えた、複数人共同編集キャラクター管理システム。
      </p>

      <div className="mt-10 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-border/60 bg-gryffindor/30 px-3 py-2 text-xs text-foreground">
          Gryffindor
        </div>
        <div className="rounded border border-border/60 bg-slytherin/30 px-3 py-2 text-xs text-foreground">
          Slytherin
        </div>
        <div className="rounded border border-border/60 bg-ravenclaw/40 px-3 py-2 text-xs text-foreground">
          Ravenclaw
        </div>
        <div className="rounded border border-border/60 bg-hufflepuff/25 px-3 py-2 text-xs text-foreground">
          Hufflepuff
        </div>
      </div>
    </main>
  );
}
