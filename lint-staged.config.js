module.exports = {
  '*.ts': ['eslint --fix', 'prettier --write'],
  '*.html': ['eslint --fix', 'prettier --write'],
  '*.{css,json,md,yml,yaml}': ['prettier --write'],
};
