import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { postId } = await req.json();
    if (!postId) {
      return Response.json({ error: 'Missing postId' }, { status: 400 });
    }

    // Post is public content, so read it with the user-scoped client.
    const posts = await base44.entities.DiscoverPost.filter({ id: postId });
    const post = posts[0];
    if (!post) {
      return Response.json({ error: 'Post not found' }, { status: 404 });
    }

    // Never notify yourself.
    if (!post.created_by_id || post.created_by_id === user.id) {
      return Response.json({ notified: false });
    }

    // Resolve the creator's email server-side only; it is never returned.
    const creators = await base44.asServiceRole.entities.User.filter({ id: post.created_by_id });
    const creator = creators[0];
    if (!creator?.email) {
      return Response.json({ notified: false });
    }

    await base44.asServiceRole.entities.Notification.create({
      user_email: creator.email,
      message: `🎉 Someone saved your photo! Thank you for inspiring our community.`,
      image_url: post.image_url,
    });

    return Response.json({ notified: true });
  } catch (error) {
    console.error('notifyDiscoverSave error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});