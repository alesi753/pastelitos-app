import sequelize from './database';
// Se importa después de la base, que es la que carga las variables del .env.
import app from './app';

const port = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');
    await sequelize.sync();
    console.log('Database synchronized.');

    app.listen(port, () => {
      console.log(`Server is running on port ${port}.`);
    });
  } catch (error) {
    console.error('Unable to connect to the database.', error);
    process.exitCode = 1;
  }
};

startServer();
