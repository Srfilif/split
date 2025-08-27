const chalk = require('chalk');

class Logger {
    static info(message) {
        const timestamp = new Date().toISOString();
        console.log(chalk.blue(`[${timestamp}]`) + chalk.cyan(' [INFO] ') + message);
    }

    static warn(message) {
        const timestamp = new Date().toISOString();
        console.log(chalk.blue(`[${timestamp}]`) + chalk.yellow(' [WARN] ') + message);
    }

    static error(message) {
        const timestamp = new Date().toISOString();
        console.log(chalk.blue(`[${timestamp}]`) + chalk.red(' [ERROR] ') + message);
    }

    static success(message) {
        const timestamp = new Date().toISOString();
        console.log(chalk.blue(`[${timestamp}]`) + chalk.green(' [SUCCESS] ') + message);
    }

    static debug(message) {
        if (process.env.NODE_ENV === 'development') {
            const timestamp = new Date().toISOString();
            console.log(chalk.blue(`[${timestamp}]`) + chalk.gray(' [DEBUG] ') + message);
        }
    }

    static command(user, command, guild = null) {
        const timestamp = new Date().toISOString();
        const guildInfo = guild ? ` en ${guild}` : ' en DM';
        console.log(chalk.blue(`[${timestamp}]`) + chalk.magenta(' [COMMAND] ') + 
                   `${user} ejecutó /${command}${guildInfo}`);
    }
}

module.exports = Logger;