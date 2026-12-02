export const demoReader = { username: 'demo_reader', first_name: 'Demo', last_name: 'Reader', join_date: '2025-01-10' };

export const readers = [demoReader,
  { username: 'map_reader', first_name: 'Hazel', last_name: 'Pine', join_date: '2025-01-10' },
  { username: 'night_index', first_name: 'Sage', last_name: 'Elm', join_date: '2025-02-11' }
];

export const publishers = [
  { publisher_id: 'PUB99001', publisher_name: 'Paper Lantern Press', country: 'Canada' },
  { publisher_id: 'PUB99002', publisher_name: 'Juniper Panel Studio', country: 'Canada' }
];

export const series = [
  { series_id: 'SER99001', series_name: 'The Copper Coast', series_description: 'A graphic adventure along a coast of impossible lighthouses.', series_status: 'Ongoing', s_start_year: 2023 },
  { series_id: 'SER99002', series_name: 'Juniper Station', series_description: 'Dispatches from the last station before the stars.', series_status: 'Completed', s_start_year: 2022, s_end_year: 2025 }
];

const creators = [
  { c_first_name: 'Mara', c_last_name: 'Rowan', pen_name: 'M. Rowan', creator_bio: 'Mara writes coastal adventures and draws maps for each story.' },
  { c_first_name: 'Kit', c_last_name: 'Linden', creator_bio: 'Kit illustrates small towns and imaginary machines.' },
  { c_first_name: 'Remy', c_last_name: 'Alder', creator_bio: 'Remy writes speculative stories about ordinary jobs.' }
];

const books = [
  {
    name: 'The Lantern Map', type: 'Comic', year: 2023, publisher: 0, series: 0, author: 0,
    description: 'A young mapmaker finds a lighthouse that only appears on handwritten maps.',
    genres: ['Adventure', 'Fantasy'], aliases: ['The Lighthouse Atlas'], volumes: [['The Vanishing Light', 144], ['Ink and Tide', 128]]
  },
  {
    name: 'Harbour of Echoes', type: 'Comic', year: 2025, publisher: 0, series: 0, author: 0, ongoing: true,
    description: 'The tide leaves behind messages from an abandoned harbour.',
    genres: ['Adventure', 'Mystery'], volumes: [['Low Tide', 128]]
  },
  {
    name: 'Last Train to Juniper', type: 'Manga', year: 2022, publisher: 1, series: 1, author: 2,
    description: 'A station keeper sends a paper conductor on one last run.',
    genres: ['Sci-Fi', 'Adventure'], volumes: [['The Last Platform', 180]]
  },
  {
    name: 'Postcards from Orbit', type: 'Manga', year: 2025, publisher: 1, series: 1, author: 2,
    description: 'Postcards from different planets arrive on a platform without a mailbox.',
    genres: ['Sci-Fi', 'Slice of Life'], volumes: [['Delivered by Starlight', 160]]
  },
  {
    name: 'A Garden of Spare Parts', type: 'Manhwa', year: 2024, publisher: 1, author: 1,
    description: 'A repair shop tries to grow a new garden from its leftover machines.',
    genres: ['Sci-Fi', 'Slice of Life'], aliases: ['The Scrap Garden'], volumes: [['Seeds and Gears', 152]]
  },
  {
    name: 'Moon Market', type: 'Manhua', year: 2026, publisher: 1, author: 2, ongoing: true,
    description: 'A night market travels between rooftops under the full moon.',
    genres: ['Fantasy', 'Mystery'], volumes: [['Opening Night', 136]]
  },
  {
    name: 'A Pocket Full of Weather', type: 'Comic', year: 2024, publisher: 0, author: 0,
    description: 'Two friends borrow the weather for a picnic and have to find a way to return it.',
    genres: ['Fantasy', 'Slice of Life'], volumes: [['Borrowed Sun', 120]]
  },
  {
    name: 'The Midnight Repair Desk', type: 'Manga', year: 2026, publisher: 1, author: 2, ongoing: true,
    description: 'The night clerk at a repair desk learns why the same old clock always comes back.',
    genres: ['Mystery', 'Slice of Life'], volumes: [['The Clock That Came Back', 168]]
  }
];

export const catalogue = books.map((book, i) => ({
  title_id: `TIT9900${i + 1}`, title_name: book.name, title_type: book.type, t_release_year: book.year,
  title_status: book.ongoing ? 'Ongoing' : 'Completed', title_description: book.description,
  ...publishers[book.publisher], series_id: series[book.series]?.series_id, series_name: series[book.series]?.series_name,
  genres: book.genres.map(genre_name => ({ genre_name })),
  aliases: (book.aliases || []).map(alternative_title => ({ alternative_title })),
  creators: [{ ...creators[book.author], role: 'Author' }, { ...creators[1], role: 'Artist' }],
  volumes: book.volumes.map(([name, pages], i) => ({ volume_number: i + 1, volume_title: name, v_page_count: pages }))
}));

export const exampleRatings = [
  { title_id: 'TIT99001', username: 'map_reader', rating_value: 9, review_text: 'The map spreads made me want to explore this coast.', review_date: '2025-11-08', contains_spoiler: false },
  { title_id: 'TIT99001', username: 'night_index', rating_value: 10 },
  { title_id: 'TIT99003', username: 'night_index', rating_value: 7 }
];

export const exampleShelves = [
  { collection_id: 'coastal-reads', collection_name: 'Coastal Reads', collection_description: 'Two stories for a rainy Saturday', username: 'map_reader',
    visibility: 'Public', created_date: '2025-11-15', entries: { TIT99001: '2025-11-15', TIT99002: '2025-11-16' } },
  { collection_id: 'late-night', collection_name: 'Late-Night Panels', collection_description: 'Stories about journeys and the places between them', username: 'night_index',
    visibility: 'Public', created_date: '2025-10-20', entries: { TIT99001: '2025-10-20', TIT99003: '2025-10-20' } }
];

export function initialState() {
  return {
    nextShelf: 1,
    history: [],
    reading: {
      TIT99001: { status_name: 'Completed', status_date: '2025-11-05' },
      TIT99004: { status_name: 'Reading', status_date: '2025-11-07' },
      TIT99005: { status_name: 'Plan to Read', status_date: '2025-11-07' }
    },
    ratings: {},
    shelves: [
      { collection_id: 'reading-history', collection_name: 'Reading History', visibility: 'Private', created_date: '2025-01-10',
        is_history: true, entries: { TIT99001: '2025-11-05', TIT99004: '2025-11-07', TIT99005: '2025-11-07' } },
      { collection_id: 'weekend-queue', collection_name: 'Weekend Queue', collection_description: 'A shelf to try adding and copying titles',
        visibility: 'Private', created_date: '2025-11-07', entries: {} }
    ]
  };
}
