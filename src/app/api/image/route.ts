import { NextResponse } from 'next/server';

// Extract Google Drive file ID from various URL formats
function extractGoogleDriveId(url: string): string | null {
  const patterns = [
    /https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /https?:\/\/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /https?:\/\/drive\.google\.com\/uc\?id=([a-zA-Z0-9_-]+)/,
    /https?:\/\/drive\.google\.com\/uc\?export=download&id=([a-zA-Z0-9_-]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

// Check if it's an ImgBB page URL
function isImgBBPageUrl(url: string): boolean {
  const imgBBPagePattern = /https?:\/\/(?:www\.)?ibb\.co(?:\.com)?\/([a-zA-Z0-9]+)/;
  return imgBBPagePattern.test(url);
}

// Fetch ImgBB page and extract direct image URL
async function getImgBBDirectUrl(pageUrl: string): Promise<string | null> {
  try {
    const response = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    
    if (!response.ok) return null;
    
    const html = await response.text();
    
    // Try to find the direct image URL in the HTML
    // ImgBB typically has og:image meta tag or image src with i.ibb.co
    const ogImageMatch = html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
    if (ogImageMatch && ogImageMatch[1]) {
      return ogImageMatch[1];
    }
    
    // Try to find i.ibb.co URL in the HTML
    const directUrlMatch = html.match(/https?:\/\/i\.ibb\.co\/[a-zA-Z0-9]+\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|gif|webp)/i);
    if (directUrlMatch && directUrlMatch[0]) {
      return directUrlMatch[0];
    }
    
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  try {
    // Check if it's a Google Drive URL
    const fileId = extractGoogleDriveId(url);
    
    if (fileId) {
      // Use the thumbnail endpoint which gives us the actual image
      const thumbnailUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
      
      const response = await fetch(thumbnailUrl, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      });

      if (!response.ok) {
        return new NextResponse('Failed to fetch image', { status: response.status });
      }

      const contentType = response.headers.get('content-type');
      
      if (contentType?.startsWith('image/')) {
        const arrayBuffer = await response.arrayBuffer();
        
        return new NextResponse(arrayBuffer, {
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=86400',
          },
        });
      }

      return NextResponse.redirect(thumbnailUrl);
    }
    
    // Check if it's an ImgBB page URL
    if (isImgBBPageUrl(url)) {
      const directUrl = await getImgBBDirectUrl(url);
      
      if (directUrl) {
        // Fetch the direct image
        const response = await fetch(directUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        });
        
        if (response.ok) {
          const contentType = response.headers.get('content-type');
          
          if (contentType?.startsWith('image/')) {
            const arrayBuffer = await response.arrayBuffer();
            
            return new NextResponse(arrayBuffer, {
              headers: {
                'Content-Type': contentType,
                'Cache-Control': 'public, max-age=86400',
              },
            });
          }
        }
        
        // Redirect to direct URL
        return NextResponse.redirect(directUrl);
      }
    }

    // Not a supported URL format, redirect to original
    return NextResponse.redirect(url);

  } catch (error) {
    console.error('Error fetching image:', error);
    return new NextResponse('Failed to fetch image', { status: 500 });
  }
}
