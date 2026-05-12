export const uuid = function (): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (x) => {
    const n = (16 * Math.random()) | 0;
    return ('x' == x ? n : (3 & n) | 8).toString(16);
  });
};

export default { uuid };
