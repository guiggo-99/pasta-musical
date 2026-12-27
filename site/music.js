'use strict';

const Music = (() => {
  const flat = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const keyOptions = flat;
  const letters = 'CDEFGAB';
  const majorScale = [0, 2, 4, 5, 7, 9, 11];
  const minorScale = [0, 2, 3, 5, 7, 8, 10];
  const tones = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const majorDegrees = [['', 0], ['♭', 1], ['', 1], ['♭', 2], ['', 2], ['', 3], ['♭', 4], ['', 4], ['♭', 5], ['', 5], ['♭', 6], ['', 6]];
  const minorDegrees = [['', 0], ['♭', 1], ['', 1], ['', 2], ['♯', 2], ['', 3], ['♭', 4], ['', 4], ['', 5], ['♯', 5], ['', 6], ['♯', 6]];
  const roots = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const chordPattern = /^([A-G])([#b♯♭]{0,2})(?<suffix>(?:(?:maj|min|dim|aug|sus|add|omit|no|alt|M|m|º|°|ø|Δ|[0-9+\-#b♯♭()¹²³⁴⁵⁶⁷⁸⁹/]))*)(?:\/([A-G])([#b♯♭]{0,2}))?$/;
  const sectionPattern = /^(\s*\[([^\[\]]+)\]\s*)(.*)$/;
  const modulo = (value, divisor) => ((value % divisor) + divisor) % divisor;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function normalizeChartText(text) {
    return text.replace(/\r\n?|\u2028|\u2029/g, '\n')
      .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\u00ad]/g, '')
      .replace(/[\u00a0\u2007\u202f]/g, ' ')
      .replace(/\t/g, '    ');
  }

  function noteNumber(note) {
    let pitch = roots[note[0]];
    for (const accidental of note.slice(1)) {
      if (accidental === '#' || accidental === '♯') pitch++;
      if (accidental === 'b' || accidental === '♭') pitch--;
    }
    return pitch;
  }

  function transposeKey(key, offset = 0) {
    const suffix = key.endsWith('m') ? 'm' : '';
    return flat[modulo(noteNumber(key) + offset, 12)] + suffix;
  }

  function keyOffset(original, target) {
    return modulo(noteNumber(target) - noteNumber(original), 12);
  }

  function label(note) {
    return note.replace(/([A-G])(b+)/g, (_, name, flats) => name + '♭'.repeat(flats.length));
  }

  function spelling(key) {
    const names = [...flat];
    const tonic = noteNumber(key);
    const letterIndex = letters.indexOf(key[0]);
    const scale = key.endsWith('m') ? minorScale : majorScale;
    scale.forEach((interval, degree) => {
      const pitch = modulo(tonic + interval, 12);
      const letter = letters[modulo(letterIndex + degree, letters.length)];
      const accidental = modulo(pitch - noteNumber(letter) + 6, 12) - 6;
      names[pitch] = letter + (accidental < 0 ? 'b'.repeat(-accidental) : '#'.repeat(accidental));
    });
    return names;
  }

  function chordDegree(pitch, accidental, suffix, bass, bassAccidental, options) {
    const [sign, degree] = options.degrees[modulo(noteNumber(pitch + accidental) + options.offset - options.tonic, 12)];
    const minor = /^(?:min|m(?!aj)|dim|º|°|ø)/.test(suffix);
    const quality = suffix.replace(/^(?:min|m(?!aj))/, '').replace(/^(?:dim|º)/, '°');
    const roman = minor ? tones[degree].toLowerCase() : tones[degree];
    if (!bass) return sign + roman + quality;
    const [bassSign, bassDegree] = options.degrees[modulo(noteNumber(bass + bassAccidental) + options.offset - options.tonic, 12)];
    return sign + roman + quality + '/' + bassSign + (bassDegree + 1);
  }

  function chordDetails(chord, options) {
    const [, root, accidental, suffix, bass, bassAccidental] = chordPattern.exec(chord);
    const { offset, names, respell } = options;
    let text = chord;
    if (respell) {
      text = names[modulo(noteNumber(root + accidental) + offset, 12)] + suffix;
      if (bass) text += '/' + names[modulo(noteNumber(bass + bassAccidental) + offset, 12)];
    }
    const degree = options.showDegrees ? chordDegree(root, accidental, suffix, bass, bassAccidental, options) : '';
    return { text: label(text), degree };
  }

  function chordLine(line, options) {
    const tokens = [...line.matchAll(/[^\s|]+|\|+/g)];
    if (!tokens.some(token => chordPattern.test(token[0]))) return null;
    if (!tokens.every(([token]) => chordPattern.test(token) || /^(?:\|+|[:/%.()]+|[xX]\d+|\d+[xX]|N\.?C\.?)$/.test(token))) return null;
    let width = 0;
    let end = 0;
    return tokens.map(([token], index) => {
      const originalColumn = tokens[index].index;
      const chord = chordPattern.test(token);
      const { text, degree } = chord ? chordDetails(token, options) : { text: token, degree: '' };
      const padding = Math.max(originalColumn - width, Number(originalColumn > end || Boolean(degree && index && tokens[index - 1][0] !== '|')));
      const columns = Math.max(text.length, degree.length);
      width += padding + columns;
      end = originalColumn + token.length;
      return { padding, columns, text, chord, degree };
    });
  }

  function transposeOptions(key, offset, showDegrees) {
    const target = transposeKey(key, offset);
    return {
      offset, showDegrees, names: spelling(target), tonic: noteNumber(target),
      degrees: target.endsWith('m') ? minorDegrees : majorDegrees,
      respell: offset % 12 !== 0 || transposeKey(key) !== key.replace('♭', 'b')
    };
  }

  function transposeChartText(chart, key, offset) {
    chart = normalizeChartText(chart);
    if (offset % 12 === 0) return chart;
    const options = transposeOptions(key, offset, false);

    function transposeLine(line) {
      const section = sectionPattern.exec(line);
      const hasHeading = section && !chordPattern.test(section[2]);
      const text = hasHeading ? section[3] : line;
      const tokens = chordLine(text.replace(/\t/g, '    '), options);
      if (tokens) {
        const prefix = hasHeading ? section[1] : '';
        return prefix + tokens.map(token => ' '.repeat(token.padding) + token.text).join('');
      }
      return line.replace(/\[([^\[\]]+)\]/g, (token, chord) =>
        chordPattern.test(chord) ? '[' + chordDetails(chord, options).text + ']' : token);
    }

    return chart.split(/(\r\n|\r|\n)/).map((line, index) => index % 2 ? line : transposeLine(line)).join('');
  }

  function parseChart(chart, key, offset, showDegrees = false) {
    const options = transposeOptions(key, offset, showDegrees);
    return normalizeChartText(chart).split('\n').flatMap(rawLine => {
      const line = rawLine.replace(/\t/g, '    ');
      const section = sectionPattern.exec(line);
      if (section && !chordPattern.test(section[2])) {
        const sectionLine = { kind: 'section', text: section[2] };
        if (!section[3]) return sectionLine;
        const following = chordLine(section[3], options);
        if (following) return [sectionLine, { kind: 'chords', chords: following }];
      }
      const bracketed = [...line.matchAll(/\[([^\[\]]+)\]/g)].filter(([, chord]) => chordPattern.test(chord));
      if (bracketed.length) {
        const pieces = [{ chord: '', degree: '', text: line.slice(0, bracketed[0].index) }];
        bracketed.forEach(([token, chord], index) => {
          const start = bracketed[index].index + token.length;
          const end = bracketed[index + 1]?.index ?? line.length;
          const detail = chordDetails(chord, options);
          pieces.push({ chord: detail.text, degree: detail.degree, text: line.slice(start, end) });
        });
        return { kind: 'inline', pieces };
      }
      const chords = chordLine(line, options);
      return chords ? { kind: 'chords', chords } : { kind: 'lyrics', text: line };
    });
  }

  function importChartText(text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('Cole ou selecione uma cifra para importar.');
    const imported = {};
    const sections = {soc: 'Refrão', start_of_chorus: 'Refrão', sov: 'Verso', start_of_verse: 'Verso',
      sob: 'Ponte', start_of_bridge: 'Ponte', sot: 'Tablatura', start_of_tab: 'Tablatura'};
    const keyPattern = /^[A-G][#b♯♭]?m?$/;
    const lines = normalizeChartText(text).split('\n');
    const chart = [];
    const contentStart = lines.findIndex(line =>
      /^\s*(?:Tom|Key)\s*:/i.test(line) || /^\s*\[/.test(line)
      || /^\s*\{(?:key|soc|sov|start_of_)/i.test(line)
      || chordLine(line, transposeOptions('C', 0, false)));
    if (contentStart > 0) {
      const headers = lines.slice(0, contentStart).map((value, index) => ({value: value.trim(), index}))
        .filter(item => item.value);
      const plainHeaders = headers.length <= 2 && headers.every(item =>
        item.value.length <= 120 && !/[:{}\[\]]|https?:\/\//i.test(item.value));
      if (plainHeaders) {
        imported.title = headers[0]?.value;
        imported.artist = headers[1]?.value;
        for (const item of headers) lines[item.index] = '';
      }
    }
    for (const line of lines) {
      const directive = /^\s*\{([a-z_]+)(?:\s*:\s*(.*?))?\}\s*$/i.exec(line);
      const metadata = /^\s*(Título|Titulo|Title|Artista|Artist|Tom|Key|BPM|Tempo)\s*:\s*(.*?)\s*$/i.exec(line);
      const tag = (directive?.[1] ?? metadata?.[1] ?? '').toLowerCase();
      const value = (directive?.[2] ?? metadata?.[2] ?? '').trim();
      if (['title', 't', 'título', 'titulo', 'artist', 'artista', 'key', 'tom', 'tempo', 'bpm'].includes(tag)) {
        if (['title', 't', 'título', 'titulo'].includes(tag) && value) imported.title = value;
        else if (['artist', 'artista'].includes(tag) && value) imported.artist = value;
        else if (['key', 'tom'].includes(tag) && keyPattern.test(value)) imported.key = transposeKey(value);
        else if (['key', 'tom'].includes(tag) && /^[A-G][#b♯♭]?m?(?=\s|$)/.test(value)) {
          imported.key = transposeKey(/^[A-G][#b♯♭]?m?/.exec(value)[0]);
        }
        else if (['tempo', 'bpm'].includes(tag) && /^\d+$/.test(value) && Number(value) >= 30 && Number(value) <= 300) imported.bpm = Number(value);
        else { chart.push(line); continue; }
      } else if (directive && sections[tag]) chart.push('[' + (value || sections[tag]) + ']');
      else if (directive && ['eoc', 'end_of_chorus', 'eov', 'end_of_verse', 'eob', 'end_of_bridge', 'eot', 'end_of_tab'].includes(tag)) chart.push('');
      else if (directive && ['comment', 'c'].includes(tag)) chart.push('[' + value + ']');
      else chart.push(line);
    }
    while (chart.length && !chart[0].trim()) chart.shift();
    while (chart.length && !chart[chart.length - 1].trim()) chart.pop();
    imported.chart = chart.join('\n');
    if (!imported.chart) throw new Error('O arquivo precisa conter o texto da cifra além dos campos de identificação.');
    if (imported.chart.length > 120000) throw new Error('O texto da cifra excede o limite de 120 mil caracteres.');
    return imported;
  }

  const demoSongs = [
    {
      id: 'luz-na-janela', title: 'Luz na Janela', artist: 'Estúdio Pasta Musical', key: 'G', bpm: 84, favorite: true, example: true,
      chart: `[Intro]
G   D/F#   Em7   Cadd9

[Verso 1]
G                     D/F#
A rua ainda dorme devagar
Em7                      Cadd9
O dia chega sem fazer sinal
G                       D/F#
Deixo uma luz acesa na janela
Em7                        Cadd9
Pra lembrar que a casa ainda é minha

[Pré-refrão]
Am7                     C
Se o tempo muda a direção
G/B                     D
Eu sigo o pulso da canção

[Refrão]
G                    D
Deixa a manhã entrar
Em7                         Cadd9
Pelas frestas do meu quarto
G                       D
Que eu tenho tanto pra cantar
Em7                     Cadd9
Mesmo que eu comece baixo

[Verso 2]
G                         D/F#
O vento vira as folhas do caderno
Em7                     Cadd9
E leva uma palavra sem querer
G                         D/F#
Desenho outra nota nesse espaço
Em7                       Cadd9
E canto o que ainda vou saber

[Pré-refrão]
Am7                     C
Se o tempo muda a direção
G/B                     D
Eu sigo o pulso da canção

[Refrão]
G                    D
Deixa a manhã entrar
Em7                         Cadd9
Pelas frestas do meu quarto
G                       D
Que eu tenho tanto pra cantar
Em7                     Cadd9
Mesmo que eu comece baixo

[Final]
G   D/F#   Em7   Cadd9   G`
    },
    {
      id: 'vento-sul', title: 'Vento Sul', artist: 'Estúdio Pasta Musical', key: 'Am', bpm: 96, favorite: false, example: true,
      chart: `[Intro]
Am   Fmaj7   C   G

[Verso]
Am               Fmaj7
O vento sul virou a esquina
C                     G
E fez as folhas me seguirem
Am                    Fmaj7
Guardei teu nome na latinha
C                     G
Que eu levo sempre por aí

[Refrão]
Fmaj7                C
Volto quando a noite vem
G                     Am
Pela mesma rua que me leva
Fmaj7                 C
Aos lugares onde você tem
G                      Am
Um pedaço de cada conversa

[Final]
Am   Fmaj7   C   G   Am`
    },
    {
      id: 'depois-da-chuva', title: 'Depois da Chuva', artist: 'Estúdio Pasta Musical', key: 'D', bpm: 72, favorite: false, example: true,
      chart: `[Intro]
D   A/C#   Bm7   G

[Verso]
[D]Depois da chuva [A/C#]eu abri a porta
[Bm7]Vi no jardim o [G]azul que sobrou
[D]O que passou já [A/C#]não me custa
[Bm7]Deixo secar o [G]chão onde estou

[Refrão]
Em7                  G
Se a tarde voltar a chover
D                        A
Fico onde eu posso escutar
Em7                    G
O som da água cair de mansinho
D                      A       D
Até o céu se acalmar`
    }
  ];
  const demoFolders = [
    { id: 'ensaio-acustico', name: 'Ensaio acústico', songIds: ['luz-na-janela', 'vento-sul'] },
    { id: 'pra-tocar-em-casa', name: 'Pra tocar em casa', songIds: ['depois-da-chuva'] }
  ];

  return { normalizeChartText, importChartText, parseChart, transposeChartText, transposeKey, keyOffset, label, clamp, keyOptions, demoSongs, demoFolders };
})();
