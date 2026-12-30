require('dotenv').config();
const { Client, GatewayIntentBits, PermissionsBitField } = require('discord.js');

const tokens = [process.env.TOKEN1, process.env.TOKEN2, process.env.TOKEN3, process.env.TOKEN4, process.env.TOKEN5, process.env.TOKEN6].filter(Boolean); // 빈 토큰 제거

// 속도와 Rate Limit 균형을 맞추기 위한 동시 전송 단위
const BATCH_SIZE = 30;

tokens.forEach((token, index) => {
    if (!token) return;

    const botIndex = index + 1;

    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
            GatewayIntentBits.GuildMembers,
        ],
    });

    client.once('clientReady', () => {
        console.log(`[봇 ${botIndex}] 로그인 완료: ${client.user.tag}`);
    });

    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        const prefix = '!';
        if (!message.content.startsWith(prefix)) return;

        const args = message.content.slice(prefix.length).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        if (command === '전송') {
            // 서버에서 관리자(Administrator) 권한이 없는 사람 차단
            const member = message.member ?? await message.guild.members.fetch(message.author.id).catch(() => null);
            if (!member || !member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return message.reply('❌ 이 명령어는 서버 관리자 권한이 있는 사람만 사용할 수 있습니다.');
            }

            const textToSend = args.join(' ');
            if (!textToSend) {
                return message.reply('전송할 내용을 입력해주세요! (예: `!전송 공지 내용`)');
            }

            const statusMessage = await message.reply('🚀 공지 전송을 시작합니다...');

            try {
                // ⭐ 조건 없이 매번 전체 멤버를 새로 불러와서 누락 방지
                await message.guild.members.fetch();

                // 봇과 명령어 작성자(본인) 제외
                const memberIds = [];
                for (const m of message.guild.members.cache.values()) {
                    if (!m.user.bot && m.id !== message.author.id) {
                        memberIds.push(m.id);
                    }
                }

                let successCount = 0;
                let failCount = 0;
                const serverName = message.guild.name;
                const noticeMessage = `📢 **[${serverName} 공지]**\n\n${textToSend}`;

                // 명령어 작성자에게 1번 발송
                const authorPromise = client.users.send(message.author.id, noticeMessage)
                    .then(() => { successCount++; })
                    .catch(() => { console.log('명령어 전송자에게 DM 발송 실패 (DM 차단 등)'); });

                // BATCH_SIZE 단위로 끊어서 빠르게 병렬 전송
                const batchPromises = [];
                for (let i = 0; i < memberIds.length; i += BATCH_SIZE) {
                    const batch = memberIds.slice(i, i + BATCH_SIZE);

                    batchPromises.push(
                        Promise.allSettled(
                            batch.map((userId) => client.users.send(userId, noticeMessage))
                        ).then((results) => {
                            for (const res of results) {
                                if (res.status === 'fulfilled') successCount++;
                                else failCount++;
                            }
                        })
                    );
                }

                await Promise.all([authorPromise, ...batchPromises]);

                await statusMessage.edit(
                    `✅ **전송이 완료되었습니다!**\n` +
                    `• **성공:** ${successCount}명\n` +
                    `• **실패:** ${failCount}명 (DM 닫힘/차단 등)`
                );
            } catch (error) {
                console.error(`[봇 ${botIndex}] 전송 중 오류 발생:`, error);
                await statusMessage.edit('❌ 공지 전송 중 오류가 발생했습니다. (봇의 권한을 확인해주세요)');
            }
        }
    });

    client.login(token).catch(err => {
        console.error(`[봇 ${botIndex}] 로그인 실패 (토큰을 확인해주세요):`, err.message);
    });
});