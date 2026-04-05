import { NextResponse } from 'next/server';

interface NewsItem {
  title: string;
  excerpt: string;
  url: string;
  image: string;
  date: string;
  source: string;
}

// Fallback news - always available
const FALLBACK_NEWS: NewsItem[] = [
  {
    title: 'Pemkab Bogor Resmikan Jalan Baru Penghubung Kecamatan',
    excerpt: 'Pembangunan infrastruktur jalan sepanjang 5 km diresmikan untuk memperlancar akses transportasi warga.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Pemkab Bogor'
  },
  {
    title: 'Festival Budaya Bogor Hadirkan 100 UMKM Lokal',
    excerpt: 'Acara festival tahunan berhasil menarik ribuan pengunjung dan mempromosikan produk lokal Kabupaten Bogor.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1551632436-cbf8dd35adfa?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Pariwisata'
  },
  {
    title: 'Program Literasi Digital untuk Pelajar Bogor',
    excerpt: 'Dinas Pendidikan meluncurkan program beasiswa komputer dan pelatihan digital untuk siswa berprestasi.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Pendidikan'
  },
  {
    title: 'Pembangunan RSUD Baru Cibinong Dimulai',
    excerpt: 'Rumah sakit umum daerah baru dengan kapasitas 500 tempat tidur mulai dibangun untuk pelayanan kesehatan masyarakat.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Kesehatan'
  },
  {
    title: 'Petani Bogor Panen Raya Padi Varietas Unggul',
    excerpt: 'Hasil panen meningkat 30% berkat program bantuan benih dan pupuk dari pemerintah daerah.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1500651230702-0e2d8a49d4ad?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Pertanian'
  },
  {
    title: 'Terminal Bogor Baru Siap Beroperasi',
    excerpt: 'Terminal terpadu dengan fasilitas modern akan melayani ribuan penumpang setiap harinya.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Perhubungan'
  },
  {
    title: 'Wisata Agro Cisarua Ramai Dikunjungi Wisatawan',
    excerpt: 'Destinasi wisata agro dengan kebun strawberi dan sayuran organik menjadi favorit keluarga.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1488459716781-31db52582fe9?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinas Pariwisata'
  },
  {
    title: 'Bantuan Sosial untuk Keluarga Pra-Sejahtera',
    excerpt: 'Program bantuan langsung tunai dan sembako disalurkan kepada 10.000 keluarga di Kabupaten Bogor.',
    url: 'https://bogorkab.go.id/berita',
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=800&h=400&fit=crop',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    source: 'Dinsos Bogor'
  }
];

// Cache
let cachedNews: NewsItem[] | null = null;
let cacheTime = 0;
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

// Newsdata.io API key
const NEWSDATA_API_KEY = 'pub_06776825468f4dfc8036d9ba7e6f39f2';

export async function GET() {
  try {
    const now = Date.now();
    
    // Return cached data if valid
    if (cachedNews && (now - cacheTime) < CACHE_DURATION) {
      return NextResponse.json({
        success: true,
        data: cachedNews,
        source: 'cache',
        cached: true,
        fetchedAt: new Date(cacheTime).toISOString()
      });
    }

    // Try to fetch from newsdata.io API
    try {
      // Fetch news about Bogor from Indonesia
      const newsDataUrl = `https://newsdata.io/api/1/news?apikey=${NEWSDATA_API_KEY}&q=bogor&country=id&language=id&size=10`;
      
      const response = await fetch(newsDataUrl, {
        headers: {
          'Accept': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        
        if (data.status === 'success' && data.results && data.results.length > 0) {
          const newsItems: NewsItem[] = data.results
            .filter((article: { title?: string; link?: string }) => article.title && article.link)
            .map((article: { 
              title: string; 
              description?: string; 
              link: string; 
              image_url?: string;
              pubDate?: string;
              source_id?: string;
            }) => ({
              title: article.title,
              excerpt: article.description 
                ? article.description.substring(0, 150) + (article.description.length > 150 ? '...' : '')
                : 'Klik untuk membaca selengkapnya...',
              url: article.link,
              image: article.image_url || `https://picsum.photos/seed/${encodeURIComponent(article.title.slice(0, 20))}/800/400`,
              date: article.pubDate 
                ? new Date(article.pubDate).toLocaleDateString('id-ID', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                  })
                : new Date().toLocaleDateString('id-ID', { 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                  }),
              source: article.source_id || 'Newsdata.io'
            }));

          // If we got enough news, cache and return
          if (newsItems.length >= 5) {
            cachedNews = newsItems.slice(0, 8);
            cacheTime = now;
            
            return NextResponse.json({
              success: true,
              data: cachedNews,
              source: 'newsdata.io',
              cached: false,
              fetchedAt: new Date().toISOString()
            });
          }
          
          // If partial results, combine with fallback
          if (newsItems.length > 0) {
            const combined = [...newsItems, ...FALLBACK_NEWS.slice(0, 8 - newsItems.length)];
            cachedNews = combined;
            cacheTime = now;
            
            return NextResponse.json({
              success: true,
              data: cachedNews,
              source: 'mixed',
              cached: false,
              fetchedAt: new Date().toISOString()
            });
          }
        }
      }
    } catch (fetchError) {
      console.error('Newsdata.io fetch error:', fetchError);
    }
    
    // Return fallback on any failure
    const shuffled = [...FALLBACK_NEWS].sort(() => Math.random() - 0.5);
    cachedNews = shuffled;
    cacheTime = now;
    
    return NextResponse.json({
      success: true,
      data: shuffled,
      source: 'fallback',
      cached: false,
      fetchedAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Error in news API:', error);
    
    return NextResponse.json({
      success: true,
      data: FALLBACK_NEWS,
      source: 'fallback',
      cached: false,
      fetchedAt: new Date().toISOString()
    });
  }
}
