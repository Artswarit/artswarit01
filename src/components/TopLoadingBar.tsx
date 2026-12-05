import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

export const TopLoadingBar = () => {
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setLoading(true);
    setProgress(30);

    const timer = setTimeout(() => {
      setProgress(100);
      setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 300);
    }, 400);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  if (!loading) return null;

  return (
    // It reports progress, so it is named and measurable rather than a bare
    // decorative strip. `motion-reduce:transition-none` keeps the state
    // changes (the information) while dropping the travel for anyone who
    // asked for less motion.
    <div
      className="fixed top-0 left-0 right-0 z-[200] h-1"
      role="progressbar"
      aria-label="Loading page"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
    >
      <div
        className="h-full bg-brand-gradient transition-[width] duration-300 ease-apple motion-reduce:transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};
