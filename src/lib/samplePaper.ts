/**
 * Draws practice prescriptions as real pictures. They go through the same reader as a phone photo,
 * so what a tester sees is a real reading, mistakes included.
 */
export interface Sample {
  id: string;
  title: { en: string; ru: string };
  note: { en: string; ru: string };
  hand: boolean;
  lines: string[];
}

export const SAMPLES: Sample[] = [
  {
    id: 'printed',
    title: { en: 'Fever and throat infection', ru: 'Bukhar aur galay ki infection' },
    note: { en: 'Printed by a clinic computer', ru: 'Clinic ke computer se nikli hui' },
    hand: false,
    lines: [
      'Tab. Augmentin 625 mg   1+0+1   5 days   after meal',
      'Tab. Panadol 500 mg   1+1+1   3 days   after meal',
      'Cap. Risek 20 mg   1+0+0   5 days   before meal',
    ],
  },
  {
    id: 'handwritten',
    title: { en: 'Cold and body pain', ru: 'Nazla aur jism ka dard' },
    note: {
      en: 'Written by hand, two medicines that should not be doubled',
      ru: 'Haath se likhi hui, do dawaiyan jo saath nahi leni chahiyen',
    },
    hand: true,
    lines: ['Tab. Brufen 400 mg   1+0+1   3 days   after meal', 'Tab. Arinac Forte   1+0+1   5 days', 'Tab. Zyrtec 10 mg   0+0+1   7 days'],
  },
  {
    id: 'longterm',
    title: { en: 'Sugar, blood pressure and thyroid', ru: 'Sugar, blood pressure aur thyroid' },
    note: { en: 'Monthly medicines, two of them taken too close together', ru: 'Mahana dawaiyan, do ka waqt aapas mein takrata hai' },
    hand: false,
    lines: [
      'Tab. Thyroxine 50 mcg   1+0+0   30 days   empty stomach',
      'Tab. Glucophage 500 mg   1+0+1   30 days   after meal',
      'Tab. Norvasc 5 mg   1+0+0   30 days',
      'Tab. CaC-1000 Plus   1+0+0   30 days   after meal',
    ],
  },
];

const W = 1240;
const INK = '#1D2FB8';

export async function drawSample(s: Sample): Promise<HTMLCanvasElement> {
  const hand = '400 46px Kalam';
  // A clinic computer prints in an ordinary office font, not in ours.
  const print = 'Arial, Helvetica, Roboto, sans-serif';
  await document.fonts.load(hand, 'Tab');

  const c = document.createElement('canvas');
  c.width = W;
  c.height = 560 + s.lines.length * 120 + 250;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);

  x.fillStyle = '#131A3A';
  x.font = `700 48px ${print}`;
  x.fillText('Practice Clinic', 80, 120);
  x.font = `400 28px ${print}`;
  x.fillStyle = '#4A5478';
  x.fillText('Sample paper for testing. Not a real patient or doctor.', 80, 168);
  x.strokeStyle = '#9AA6C4';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(80, 210);
  x.lineTo(W - 80, 210);
  x.stroke();

  x.font = 'italic 700 92px Georgia, serif';
  x.fillStyle = '#131A3A';
  x.fillText('Rx', 80, 350);

  s.lines.forEach((line, i) => {
    const y = 470 + i * 120;
    x.save();
    x.translate(80, y);
    if (s.hand) {
      // A pen never keeps a perfectly straight line.
      x.rotate(((i % 2 ? 1 : -1) * 0.35 * Math.PI) / 180);
      x.font = hand;
      x.fillStyle = INK;
      x.fillText(line.replace(/ {3}/g, '    '), 0, 0);
    } else {
      x.font = `400 34px ${print}`;
      x.fillStyle = '#131A3A';
      x.fillText(line, 0, 0);
    }
    x.restore();
  });

  const foot = c.height - 90;
  x.font = `400 26px ${print}`;
  x.fillStyle = '#4A5478';
  x.fillText('Signature', W - 320, foot + 34);
  x.beginPath();
  x.moveTo(W - 420, foot);
  x.lineTo(W - 80, foot);
  x.stroke();
  return c;
}
