import { stringify } from 'yaml';
import { CRAFTS, SOCIAL_NETWORKS } from '../content.config';

/**
 * Turns what the editor typed into the Markdown file the site reads.
 *
 * The site's own schema is the real gate - a bad file fails the build - but
 * failing a build is a terrible way to tell someone they forgot a photo
 * caption. So the same rules are checked here first, and reported next to
 * the field they belong to.
 */

export interface FieldError {
  field: string;
  message: string;
}

/** One of the extra angles: the same shape as the main photograph. */
export interface PieceViewInput {
  /** Existing file name, kept when no new photograph is uploaded. */
  image: string;
  alt: string;
  upload?: File;
}

/** How many extra angles a piece may carry, on top of the main one. */
export const MAX_EXTRA_VIEWS = 2;

export interface PieceInput {
  id: string;
  title: string;
  description: string;
  alt: string;
  price: string;
  /** Existing file name, kept when no new photograph is uploaded. */
  image: string;
  /** New upload, if any. */
  upload?: File;
  /** Up to MAX_EXTRA_VIEWS further angles of the same piece. */
  views: PieceViewInput[];
}

export interface ArtisanInput {
  slug: string;
  name: string;
  workshop: string;
  craft: string;
  summary: string;
  photoAlt: string;
  photo: string;
  photoUpload?: File;
  address: string;
  directions: string;
  mapUrl: string;
  email: string;
  phone: string;
  whatsapp: string;
  website: string;
  instagram: string;
  commissions: boolean;
  shipping: boolean;
  featured: boolean;
  order: string;
  body: string;
  pieces: PieceInput[];
}

const E164 = /^\+[1-9]\d{6,14}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Accent-stripped, lowercase, hyphenated. Used for folders and file names. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** The formats the site's image pipeline can actually read. */
export const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'avif'] as const;

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

/**
 * Keeps an uploaded file name predictable and safe to put in a URL.
 *
 * Returns null for a format the build cannot read, rather than renaming it
 * to .jpg and hoping. That rename is how a HEIC straight off an iPhone used
 * to reach the repository calling itself a JPEG: the commit went through,
 * and the site then failed to rebuild, minutes later, somewhere else. The
 * form rejects those before they get here; this is the backstop.
 */
export function safeFileName(original: string, fallback: string): string | null {
  const extension = extensionOf(original);
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) return null;
  const base = original.slice(0, original.lastIndexOf('.'));
  return `${slugify(base) || fallback}.${extension}`;
}

/**
 * Netlify buffers the whole request and caps it at 6 MB, and a binary body
 * travels base64-encoded, which costs about a third more. That leaves
 * roughly 4.5 MB for every photograph in the form put together - not per
 * photograph. These two caps sit under that with room for the text fields.
 *
 * In practice the browser shrinks each photograph to a few hundred KB
 * before it is ever sent, so these are a backstop rather than the rule.
 */
export const MAX_UPLOAD_BYTES = 2.5 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024;

/** "1,8 MB", for a message someone has to act on. */
export function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function validate(input: ArtisanInput): FieldError[] {
  const errors: FieldError[] = [];
  const add = (field: string, message: string) => errors.push({ field, message });

  /**
   * The address of the page is built from the name, so it is only worth
   * mentioning once there is a name to build it from. Otherwise an empty
   * form complains about a field nobody filled in and cannot see.
   */
  if (!SLUG.test(input.slug) && input.name.trim().length >= 2) {
    add(
      'slug',
      'Con ese nome non se pode construír o enderezo da ficha. Escribe o nome do obradoiro, ou o nome con letras normais.',
    );
  }
  if (input.name.trim().length < 2) {
    add('name', 'Escribe o nome e os apelidos da persoa. Por exemplo: María Varela Souto.');
  }
  if (input.workshop.trim() && input.workshop.trim().length < 2) {
    add('workshop', 'Ou escribes o nome do obradoiro enteiro, ou déixao baleiro.');
  }
  if (!(CRAFTS as readonly string[]).includes(input.craft)) {
    add('craft', 'Escolle un oficio na lista.');
  }

  const summary = input.summary.trim();
  if (summary.length === 0) {
    add('summary', 'Escribe unha ou dúas liñas sobre o artesán: é o que se le na lista e o que sae en Google.');
  } else if (summary.length < 20) {
    add('summary', `Quédanlle ${20 - summary.length} caracteres para chegar ao mínimo de 20.`);
  } else if (summary.length > 200) {
    add('summary', `Sóbranlle ${summary.length - 200} caracteres: o máximo son 200.`);
  }

  if (!input.photo && !input.photoUpload) {
    add('photoUpload', 'Escolle unha foto de perfil. Vale unha do artesán ou do seu obradoiro.');
  }
  if (input.photoAlt.trim().length === 0) {
    add('photoAlt', 'Conta o que se ve na foto, para quen non pode vela. Por exemplo: «unha muller xunto a unha impresora 3D no seu obradoiro».');
  } else if (input.photoAlt.trim().length < 15) {
    add('photoAlt', 'Un pouco máis: fan falla 15 caracteres como mínimo para que sirva de algo.');
  }

  if (input.address.trim() && input.address.trim().length < 5) {
    add('address', 'Ou escribes o enderezo enteiro, ou déixao baleiro: non é obrigatorio.');
  }
  if (input.mapUrl.trim() && !/^https?:\/\//.test(input.mapUrl.trim())) {
    add('mapUrl', 'Pega a ligazón enteira do mapa, a que empeza por https://');
  }

  // At least one way to reach them. Which one is up to the artisan: the
  // schema asks the same, and a page with no contact at all is pointless.
  const contacts = [input.email, input.phone, input.whatsapp].filter((value) => value.trim());
  if (contacts.length === 0) {
    add('contact', 'Fai falla polo menos unha forma de contacto: correo, teléfono ou WhatsApp. Chega con unha.');
  }
  if (input.email.trim() && !EMAIL.test(input.email.trim())) {
    add('email', 'Iso non parece un correo. Ten que levar unha arroba e un punto: nome@exemplo.gal');
  }
  for (const [field, value] of [
    ['phone', input.phone],
    ['whatsapp', input.whatsapp],
  ] as const) {
    if (value.trim() && !E164.test(value.trim())) {
      add(
        field,
        'Co prefixo do país e todo seguido, sen espazos nin guións. Por exemplo: +34981234567',
      );
    }
  }
  if (input.website.trim() && !/^https?:\/\//.test(input.website.trim())) {
    add('website', 'Pega a dirección enteira, empezando por https://');
  }
  if (input.instagram.trim() && !/^https?:\/\//.test(input.instagram.trim())) {
    add('instagram', 'Pega a dirección enteira do perfil, empezando por https://instagram.com/');
  }

  if (input.pieces.length === 0) {
    add('pieces', 'Fai falla polo menos unha peza: unha foto e un título chegan.');
  }

  const seen = new Set<string>();
  input.pieces.forEach((piece, i) => {
    const where = `pieces.${i}`;
    if (!SLUG.test(piece.id)) {
      add(`${where}.id`, 'O código só pode levar minúsculas, números e guións.');
    } else if (seen.has(piece.id)) {
      add(`${where}.id`, 'Hai dúas pezas co mesmo código.');
    }
    seen.add(piece.id);

    if (piece.title.trim().length < 2) {
      add(`${where}.title`, 'Ponlle nome á peza. Por exemplo: Polbo articulado.');
    }
    if (piece.description.trim() && piece.description.trim().length < 10) {
      add(`${where}.description`, 'Ou escribes unha liña enteira, ou déixao baleiro: non é obrigatorio.');
    }
    if (piece.alt.trim().length === 0) {
      add(`${where}.alt`, 'Conta o que se ve na foto, para quen non pode vela.');
    } else if (piece.alt.trim().length < 15) {
      add(`${where}.alt`, 'Un pouco máis: fan falla 15 caracteres como mínimo.');
    }
    if (!piece.image && !piece.upload) {
      add(`${where}.upload`, 'Escolle unha foto da peza.');
    }

    const price = piece.price.trim().replace(',', '.');
    if (price && !(Number(price) > 0)) {
      add(`${where}.price`, 'Só o número, sen o símbolo do euro. Déixao baleiro e porá «Consultar».');
    }
  });

  // Photographs: the format first, then the size. Both are rejected here
  // rather than at build time, which happens minutes later and elsewhere.
  const uploads = [
    ...(input.photoUpload ? [{ field: 'photoUpload', file: input.photoUpload }] : []),
    ...input.pieces.flatMap((piece, i) => [
      ...(piece.upload ? [{ field: `pieces.${i}.upload`, file: piece.upload }] : []),
      ...piece.views.flatMap((view, v) =>
        view.upload ? [{ field: `pieces.${i}.views.${v}.upload`, file: view.upload }] : [],
      ),
    ]),
  ];

  let total = 0;
  for (const { field, file } of uploads) {
    total += file.size;
    const extension = extensionOf(file.name);
    if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
      add(
        field,
        extension === 'heic' || extension === 'heif'
          ? `«${file.name}» é un HEIC, o formato que usa o iPhone por defecto, e a web non o entende. No iPhone: Axustes › Cámara › Formatos › «Máis compatible», e volve sacala. Ou mándaa por WhatsApp a ti mesmo e garda a que chega, que xa vén en JPG.`
          : `«${file.name}» non é unha imaxe que a web poida ler. Valen JPG, PNG, WEBP e AVIF.`,
      );
    } else if (file.size > MAX_UPLOAD_BYTES) {
      add(field, `«${file.name}» ocupa ${megabytes(file.size)} e o tope por foto é ${megabytes(MAX_UPLOAD_BYTES)}.`);
    }
  }

  if (total > MAX_TOTAL_UPLOAD_BYTES) {
    add(
      'upload',
      `Entre todas, as fotos ocupan ${megabytes(total)}, e de golpe non caben máis de ${megabytes(MAX_TOTAL_UPLOAD_BYTES)}. Garda o que levas, e engade as pezas que faltan nunha segunda vez.`,
    );
  }

  return errors;
}

/** Drops blank optional values so they never reach the file as `""`. */
function clean<T extends Record<string, unknown>>(object: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== '' && value !== undefined),
  ) as Partial<T>;
}

/**
 * Builds the Markdown file. Image names are resolved by the caller, which
 * knows which uploads actually happened.
 */
export function toMarkdown(
  input: ArtisanInput,
  images: { photo: string; pieces: { image: string; views: string[] }[] },
): string {
  const order = Number(input.order);

  const frontmatter = {
    name: input.name.trim(),
    // Optional fields are left out of the file entirely rather than written
    // as "", which is what the schema's blank() would otherwise have to undo.
    ...(input.workshop.trim() ? { workshop: input.workshop.trim() } : {}),
    craft: input.craft,
    featured: input.featured,
    order: Number.isFinite(order) ? order : 99,
    summary: input.summary.trim(),
    photo: { src: images.photo, alt: input.photoAlt.trim() },
    location: clean({
      address: input.address.trim(),
      directions: input.directions.trim(),
      mapUrl: input.mapUrl.trim(),
    }),
    contact: clean({
      email: input.email.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim(),
      website: input.website.trim(),
    }),
    social: input.instagram.trim()
      ? [{ network: 'instagram' as const, url: input.instagram.trim() }]
      : [],
    commissions: input.commissions,
    shipping: input.shipping,
    pieces: input.pieces.map((piece, i) => {
      const price = piece.price.trim().replace(',', '.');
      const resolved = images.pieces[i] ?? { image: piece.image, views: [] };

      // Only the angles that actually ended up with a file. A view whose
      // photograph was never chosen is a row the editor left alone.
      const views = piece.views
        .map((view, v) => ({ src: resolved.views[v] ?? '', alt: view.alt.trim() }))
        .filter((view) => view.src)
        .map((view) => (view.alt ? view : { src: view.src }));

      return {
        id: piece.id,
        image: resolved.image,
        alt: piece.alt.trim(),
        title: piece.title.trim(),
        ...(piece.description.trim() ? { description: piece.description.trim() } : {}),
        price: price ? Number(price) : null,
        ...(views.length > 0 ? { views } : {}),
      };
    }),
  };

  // lineWidth 0 stops the serialiser folding long sentences across lines,
  // which keeps the files readable and the diffs small.
  const yaml = stringify(frontmatter, { lineWidth: 0 });
  const body = input.body.trim();

  return `---\n${yaml}---\n\n${body}\n`;
}

export const SOCIAL = SOCIAL_NETWORKS;
