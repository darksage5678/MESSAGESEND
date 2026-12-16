require('dotenv').config();
const { Client, GatewayIntentBits, PermissionsBitField } = require('discord.js');

const tokens = [process.env.TOKEN1, process.env.TOKEN2, process.env.TOKEN3, process.env.TOKEN4, process.env.TOKEN5,];

// 속도와 Rate Limit 균형을 맞추기 위한 동시 전송 단위
const BATCH_SIZE = 15;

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
            // ⭐ 서버에서 관리자(Administrator) 권한이 없는 사람 차단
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
                // 이미 캐시에 멤버가 있다면 바로 쓰고, 없으면 한 번만 불러옵니다.
                if (message.guild.members.cache.size <= 1) {
                    await message.guild.members.fetch();
                }

                // 봇과 명령어 작성자(본인) 제외
                const members = message.guild.members.cache.filter(
                    m => !m.user.bot && m.id !== message.author.id
                );
                const memberArray = Array.from(members.values());

                let successCount = 0;
                let failCount = 0;
                const serverName = message.guild.name;
                const noticeMessage = `📢 **[${serverName} 공지]**\n\n${textToSend}`;

                // 명령어 작성자에게 1번 발송
                try {
                    await message.author.send(noticeMessage);
                } catch (e) {
                    console.log('명령어 전송자에게 DM 발송 실패 (DM 차단 등)');
                }

                // BATCH_SIZE 단위로 끊어서 빠르게 병렬 전송
                for (let i = 0; i < memberArray.length; i += BATCH_SIZE) {
                    const batch = memberArray.slice(i, i + BATCH_SIZE);

                    const results = await Promise.all(
                        batch.map(async (targetMember) => {
                            try {
                                await targetMember.send(noticeMessage);
                                return 'success';
                            } catch (err) {
                                return 'fail';
                            }
                        })
                    );

                    for (const res of results) {
                        if (res === 'success') successCount++;
                        else failCount++;
                    }
                }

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