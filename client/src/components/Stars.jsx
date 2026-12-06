import { FaStar, FaStarHalfAlt, FaRegStar } from 'react-icons/fa';

export default function Stars({ value = 0, size = 14 }) {
  const stars = [1, 2, 3, 4, 5].map((i) => {
    if (value >= i) return <FaStar key={i} size={size} />;
    if (value >= i - 0.5) return <FaStarHalfAlt key={i} size={size} />;
    return <FaRegStar key={i} size={size} className="off" />;
  });
  return (
    <span className="stars" role="img" aria-label={`Rated ${Number(value).toFixed(1)} out of 5`}>
      {stars}
    </span>
  );
}
