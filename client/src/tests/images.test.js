import { imgUrl } from '../utils/images';

describe('imgUrl', () => {
  const cld = 'https://res.cloudinary.com/demo/image/upload/v1712345/luxesphere/products/watch.jpg';

  it('adds auto format, auto quality and a width to Cloudinary images', () => {
    expect(imgUrl(cld, 400)).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_400/v1712345/luxesphere/products/watch.jpg');
  });

  it('leaves other hosts, data URLs, empty values and already-transformed URLs alone', () => {
    expect(imgUrl('https://cdn.dummyjson.com/a.png', 400)).toBe('https://cdn.dummyjson.com/a.png');
    expect(imgUrl('data:image/jpeg;base64,xx', 400)).toBe('data:image/jpeg;base64,xx');
    expect(imgUrl(undefined)).toBeUndefined();
    const done = 'https://res.cloudinary.com/demo/image/upload/w_200,c_fill/v1/x.jpg';
    expect(imgUrl(done, 400)).toBe(done);
  });
});
