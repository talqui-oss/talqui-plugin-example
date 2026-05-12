module.exports = async () => {
  process.env.TZ = 'UTC';
  process.env.NODE_ENV = 'test';
};
