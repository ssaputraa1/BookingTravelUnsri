"use client";

import { useMemo } from "react";

const MATRIX_SIZE = 25;

function fnv1aHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0 || 0x1a2b3c4d;
}

function createPrng(seed: number): () => number {
  let state = seed >>> 0 || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function isFinderCell(row: number, col: number): boolean | null {
  const origins: Array<[number, number]> = [
    [0, 0],
    [0, MATRIX_SIZE - 7],
    [MATRIX_SIZE - 7, 0],
  ];

  for (const [or, oc] of origins) {
    const dr = row - or;
    const dc = col - oc;

    // 7x7 finder box
    if (dr >= 0 && dr < 7 && dc >= 0 && dc < 7) {
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    }

    // 1-sel separator putih di sekeliling finder box
    if (dr >= -1 && dr <= 7 && dc >= -1 && dc <= 7) {
      return false;
    }
  }

  return null;
}

function isAlignmentCell(row: number, col: number): boolean | null {
  // Pola alignment 5x5 di kanan bawah (pusat 18,18 untuk matriks 25x25)
  const dr = Math.abs(row - 18);
  const dc = Math.abs(col - 18);
  if (dr <= 2 && dc <= 2) {
    if (dr === 2 || dc === 2) return true;
    if (dr === 0 && dc === 0) return true;
    return false;
  }
  return null;
}

function buildDeterministicMatrix(kodeQris: string): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: MATRIX_SIZE }, () =>
    Array.from({ length: MATRIX_SIZE }, () => false)
  );
  const nextRand = createPrng(fnv1aHash(kodeQris));

  for (let row = 0; row < MATRIX_SIZE; row += 1) {
    for (let col = 0; col < MATRIX_SIZE; col += 1) {
      const finder = isFinderCell(row, col);
      if (finder !== null) {
        matrix[row][col] = finder;
        continue;
      }

      const alignment = isAlignmentCell(row, col);
      if (alignment !== null) {
        matrix[row][col] = alignment;
        continue;
      }

      // Timing pattern pada baris 6 & kolom 6
      if (row === 6 || col === 6) {
        matrix[row][col] = (row + col) % 2 === 0;
        continue;
      }

      // Titik modul gelap standar
      if (row === MATRIX_SIZE - 8 && col === 8) {
        matrix[row][col] = true;
        continue;
      }

      // Isi modul data deterministik dari kodeQris
      const randVal = nextRand();
      matrix[row][col] = (randVal & 1) === 1;
    }
  }

  return matrix;
}

export function QrisPatternSvg({
  kodeQris,
  size = 200,
}: {
  kodeQris: string;
  size?: number;
}) {
  const darkCells = useMemo(() => {
    const matrix = buildDeterministicMatrix(kodeQris);
    const cells: Array<{ x: number; y: number }> = [];
    for (let row = 0; row < MATRIX_SIZE; row += 1) {
      for (let col = 0; col < MATRIX_SIZE; col += 1) {
        if (matrix[row][col]) {
          cells.push({ x: col, y: row });
        }
      }
    }
    return cells;
  }, [kodeQris]);

  const quietZone = 2;
  const viewBoxSize = MATRIX_SIZE + quietZone * 2;

  return (
    <div className="inline-flex flex-col items-center bg-white border border-cream-border rounded-2xl p-4 shadow-sm">
      <div className="w-full flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-stone-200">
        <span className="font-mono text-[10px] font-bold tracking-widest text-forest">
          QRIS
        </span>
        <span className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
          UNSRI TRAVEL PAY
        </span>
      </div>

      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        role="img"
        aria-label={`Kode QRIS ${kodeQris}`}
        shapeRendering="crispEdges"
        className="rounded-lg bg-white"
      >
        <rect
          x={0}
          y={0}
          width={viewBoxSize}
          height={viewBoxSize}
          fill="#FFFFFF"
        />
        {darkCells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x + quietZone}
            y={cell.y + quietZone}
            width={1}
            height={1}
            fill="#143326"
          />
        ))}
      </svg>

      <p className="mt-2.5 font-mono text-[10px] font-medium text-stone-600 text-center break-all max-w-[220px]">
        {kodeQris}
      </p>
    </div>
  );
}
